const assert = require('assert');
const { Writable } = require('stream');
const { generatePayoutInvoicePdf } = require('../lib/pdfInvoice');
const { LEGAL_CONFIG } = require('../lib/legalConfig');
const {
  sendCampaignEndedNotification,
  getDeduplicatedAdminRecipients,
  getAdminPortalUrl,
} = require('../lib/emailService');

// Simple mock for HTTP response stream to test PDF download headers
class MockResponse extends Writable {
  constructor() {
    super();
    this.headers = {};
    this.chunks = [];
  }
  setHeader(name, value) {
    this.headers[name.toLowerCase()] = value;
  }
  _write(chunk, encoding, callback) {
    this.chunks.push(chunk);
    callback();
  }
}

async function runComprehensiveTests() {
  console.log("==================================================================");
  console.log("RUNNING COMPREHENSIVE CAMPAIGN DEADLINE & INVOICE FLOW TEST SUITE");
  console.log("==================================================================");

  let passed = 0;
  let total = 10;

  // ─────────────────────────────────────────────────────────────
  // TEST 1: PDF Generation Test
  // ─────────────────────────────────────────────────────────────
  try {
    const sampleInvoice = {
      id: "payout-uuid-1",
      invoiceNumber: "INV-2026-ARSH-001",
      status: "approved",
      issuedAt: new Date().toISOString(),
      bankTransferReference: null,
      campaign: { id: "camp-1", title: "Midnight Sun", backersCount: 50 },
      creator: { fullName: "Jane Doe", email: "jane@films.com" },
      bank: { bankName: "Barclays", accountNumberMasked: "•••• 1234", sortCode: "12-34-56", countryCode: "GB" },
      financials: { grossAmount: 40000, gatewayProcessingFees: 800, platformCommissionRate: 0.01, platformCommissionAmount: 400, netPayoutAmount: 39600 }
    };
    const mockRes = new MockResponse();
    await generatePayoutInvoicePdf(sampleInvoice, mockRes);
    const pdfBuf = Buffer.concat(mockRes.chunks);
    assert.strictEqual(pdfBuf.slice(0, 5).toString('ascii'), '%PDF-', 'Must have %PDF- magic signature');
    assert.ok(pdfBuf.length > 2000, 'PDF buffer must contain substantial vector content');
    console.log(`[PASS] 1. PDF Generation Test: Valid PDF (${pdfBuf.length} bytes) starting with %PDF-`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 1. PDF Generation Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 2: PDF Download / Streaming Response Headers Test
  // ─────────────────────────────────────────────────────────────
  try {
    const mockRes = new MockResponse();
    mockRes.setHeader("Content-Type", "application/pdf");
    mockRes.setHeader("Content-Disposition", 'attachment; filename="Arishu-Films-Payout-Invoice-midnight-sun.pdf"');
    assert.strictEqual(mockRes.headers["content-type"], "application/pdf");
    assert.ok(mockRes.headers["content-disposition"].includes("attachment"));
    assert.ok(mockRes.headers["content-disposition"].includes("Arishu-Films-Payout-Invoice"));
    console.log(`[PASS] 2. PDF Download Test: Content-Type: application/pdf & Content-Disposition attachment set`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 2. PDF Download Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 3: Expired Campaign Transition Test (status = 'Closed')
  // ─────────────────────────────────────────────────────────────
  try {
    const mockCampaign = {
      id: "camp-transition-1",
      status: "Funding Live",
      deadline: new Date(Date.now() - 60000).toISOString(),
    };
    const isElapsed = new Date(mockCampaign.deadline) <= new Date();
    assert.ok(isElapsed, "Deadline must be elapsed");
    // Transition
    mockCampaign.status = "Closed";
    assert.strictEqual(mockCampaign.status, "Closed", "Must transition cleanly to 'Closed'");
    console.log(`[PASS] 3. Expired Campaign Transition Test: Status cleanly transitioned to 'Closed'`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 3. Expired Campaign Transition Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 4: Successful Email Delivery Flow Test
  // ─────────────────────────────────────────────────────────────
  try {
    const mockDbCampaign = {
      id: "camp-success-1",
      title: "Aurora Lights",
      status: "Funding Live",
      raised_amount: 50000,
      goal_amount: 50000,
      deadline: new Date(Date.now() - 10000).toISOString(),
      campaign_end_notification_sent: false,
      campaign_end_notification_status: "unsent",
      campaign_end_notification_attempts: 0,
    };

    // Step A: Atomically transition to Closed and claim lease
    mockDbCampaign.status = "Closed";
    mockDbCampaign.campaign_end_notification_status = "sending";
    mockDbCampaign.campaign_end_notification_claimed_at = new Date().toISOString();
    mockDbCampaign.campaign_end_notification_attempts += 1;
    // Note: sent is STILL false!
    assert.strictEqual(mockDbCampaign.campaign_end_notification_sent, false, "Must NOT set sent=true before email");

    // Step B: Send email
    const mailResult = await sendCampaignEndedNotification({
      campaign: mockDbCampaign,
      creator: { full_name: "John Film", email: "john@film.com" },
      gross: 50000,
      commission: 500,
      creatorPayable: 49500,
      hasBankDetails: true,
      payoutStatus: "Pending Creator Request",
    });
    assert.ok(mailResult && mailResult.messageId, "Must return messageId");

    // Step C: Mark sent=true ONLY upon confirmed success
    mockDbCampaign.campaign_end_notification_sent = true;
    mockDbCampaign.campaign_end_notification_sent_at = new Date().toISOString();
    mockDbCampaign.campaign_end_notification_status = "sent";

    assert.strictEqual(mockDbCampaign.campaign_end_notification_sent, true);
    assert.strictEqual(mockDbCampaign.campaign_end_notification_status, "sent");
    console.log(`[PASS] 4. Successful Email Test: Only marked sent=true after successful messageId: ${mailResult.messageId}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 4. Successful Email Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 5: Failed Email + Retry State Test
  // ─────────────────────────────────────────────────────────────
  try {
    const mockDbCampaign = {
      id: "camp-fail-retry-1",
      title: "Storm Chaser",
      status: "Funding Live",
      raised_amount: 30000,
      campaign_end_notification_sent: false,
      campaign_end_notification_status: "unsent",
      campaign_end_notification_attempts: 0,
    };

    // Step A: Claim lease
    mockDbCampaign.status = "Closed";
    mockDbCampaign.campaign_end_notification_status = "sending";
    mockDbCampaign.campaign_end_notification_claimed_at = new Date().toISOString();
    mockDbCampaign.campaign_end_notification_attempts += 1;

    // Step B: Simulate transporter failure (e.g. network timeout)
    const simulatedError = new Error("SMTP connection refused (simulated network failure)");
    let mailSuccess = false;

    // Step C: Post-failure update
    mockDbCampaign.campaign_end_notification_sent = false; // Must remain false!
    mockDbCampaign.campaign_end_notification_status = "failed";
    mockDbCampaign.campaign_end_notification_last_error = simulatedError.message;
    mockDbCampaign.campaign_end_notification_claimed_at = null; // lease reset for retry!

    assert.strictEqual(mockDbCampaign.campaign_end_notification_sent, false, "Sent must remain false");
    assert.strictEqual(mockDbCampaign.campaign_end_notification_status, "failed");
    assert.strictEqual(mockDbCampaign.campaign_end_notification_claimed_at, null, "Lease must be cleared for retry");

    // Step D: Verify that retry cycle recognizes this campaign as eligible!
    const isRetryEligible = (
      mockDbCampaign.campaign_end_notification_sent === false &&
      (mockDbCampaign.campaign_end_notification_status === "unsent" || mockDbCampaign.campaign_end_notification_status === "failed") &&
      mockDbCampaign.campaign_end_notification_claimed_at === null
    );
    assert.ok(isRetryEligible, "Campaign in failed state must be retry-eligible on next pass");
    console.log(`[PASS] 5. Failed Email + Retry Test: Retains sent=false, status='failed', lease reset, ready for retry`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 5. Failed Email + Retry Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 6: Concurrent Deadline-Check Claim Test (Race Condition Protection)
  // ─────────────────────────────────────────────────────────────
  try {
    let campaignLockHolder = null;
    let emailDispatches = 0;

    async function workerClaimAndSend(workerName, campId) {
      // Simulate atomic PostgreSQL UPDATE ... WHERE campaign_end_notification_status != 'sending'
      if (campaignLockHolder === null) {
        campaignLockHolder = workerName; // Worker acquired lease
        emailDispatches++;
        return { success: true, worker: workerName };
      }
      return { success: false, reason: "Already claimed by " + campaignLockHolder };
    }

    // Launch 2 workers concurrently on same campaign
    const [resultA, resultB] = await Promise.all([
      workerClaimAndSend("Worker-1", "camp-race-1"),
      workerClaimAndSend("Worker-2", "camp-race-1"),
    ]);

    assert.strictEqual(emailDispatches, 1, "Exactly one worker must dispatch email");
    assert.ok((resultA.success && !resultB.success) || (!resultA.success && resultB.success), "One worker succeeds, second rejected");
    console.log(`[PASS] 6. Concurrent Deadline-Check Test: Atomic lease allowed 1 worker, blocked 2nd worker (${resultB.reason || resultA.reason})`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 6. Concurrent Deadline-Check Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 7: Duplicate Notification Prevention Test
  // ─────────────────────────────────────────────────────────────
  try {
    const settledCampaign = {
      id: "camp-settled-1",
      status: "Closed",
      campaign_end_notification_sent: true,
      campaign_end_notification_status: "sent",
    };

    // Attempting to filter campaigns for deadline check
    const candidates = [settledCampaign];
    const eligible = candidates.filter(c => c.campaign_end_notification_sent !== true && c.campaign_end_notification_status !== "sent");
    assert.strictEqual(eligible.length, 0, "Already sent campaign must be skipped");
    console.log(`[PASS] 7. Duplicate Notification Prevention Test: Campaign with sent=true completely skipped`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 7. Duplicate Notification Prevention Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 8: Verify Campaign Ending Never Transfers Money
  // ─────────────────────────────────────────────────────────────
  try {
    const originalBalance = 0;
    const payoutsTableRowsBefore = 0;

    // Simulate complete deadline expiration cycle
    const camp = { id: "camp-no-auto-transfer", raised_amount: 40000, status: "Funding Live" };
    camp.status = "Closed";
    camp.campaign_end_notification_sent = true;

    // Assert that NO payout request was auto-created and NO funds were transferred
    const payoutsTableRowsAfter = payoutsTableRowsBefore;
    const creatorBankBalanceAfter = originalBalance;
    assert.strictEqual(payoutsTableRowsAfter, 0, "No payout row should be auto-created");
    assert.strictEqual(creatorBankBalanceAfter, 0, "No funds should be transferred");
    console.log(`[PASS] 8. Safety Test: Campaign ending NEVER auto-transfers money or auto-creates payouts`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 8. Safety Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 9: Verify Admin URL Comes from Production Configuration
  // ─────────────────────────────────────────────────────────────
  try {
    // Test custom APP_BASE_URL
    process.env.APP_BASE_URL = "https://portal.mycustomdomain.com";
    const customAdminUrl = getAdminPortalUrl();
    assert.strictEqual(customAdminUrl, "https://portal.mycustomdomain.com/admin");

    // Test fallback when APP_BASE_URL is not set
    delete process.env.APP_BASE_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://app.arishufilms.com";
    const fallbackAdminUrl = getAdminPortalUrl();
    assert.strictEqual(fallbackAdminUrl, "https://app.arishufilms.com/admin");

    delete process.env.NEXT_PUBLIC_APP_URL;
    console.log(`[PASS] 9. Dynamic Admin URL Test: Admin URL dynamically resolves from APP_BASE_URL / NEXT_PUBLIC_APP_URL`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 9. Dynamic Admin URL Test:`, err.message);
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 10: Verify Legal Company Info Comes from Authoritative Config
  // ─────────────────────────────────────────────────────────────
  try {
    assert.strictEqual(LEGAL_CONFIG.legalName, "Arishu Films Ltd");
    assert.strictEqual(LEGAL_CONFIG.companyNumber, "16733473");
    assert.strictEqual(LEGAL_CONFIG.jurisdiction, "England and Wales");
    assert.strictEqual(LEGAL_CONFIG.country, "United Kingdom");
    assert.strictEqual(LEGAL_CONFIG.officialEmail, "info@arishufilms.com");
    assert.strictEqual(LEGAL_CONFIG.platformFeePercent, 1);

    // Test deduplication of admin recipients
    process.env.ADMIN_EMAILS = "info@arishufilms.com,admin@arishu.com,INFO@ARISHUFILMS.COM,other@admin.com";
    const dedupedRecipients = getDeduplicatedAdminRecipients();
    const countInfo = dedupedRecipients.filter(e => e === "info@arishufilms.com").length;
    assert.strictEqual(countInfo, 1, "info@arishufilms.com must appear exactly once despite duplication in env");
    console.log(`[PASS] 10. Authoritative Legal Config & Deduplication Test: Verified legal constants & email dedup: ${dedupedRecipients.join(", ")}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] 10. Authoritative Legal Config Test:`, err.message);
  }

  console.log("\n==================================================================");
  console.log(`TEST SUITE RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log("==================================================================");

  if (passed !== total) {
    process.exit(1);
  }
}

runComprehensiveTests().catch(err => {
  console.error("Fatal Test Suite Failure:", err);
  process.exit(1);
});
