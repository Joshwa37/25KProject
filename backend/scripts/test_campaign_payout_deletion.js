// Comprehensive Test Suite for Campaign Lifecycle & Payout-Paid Deletion Architecture
// Run: node scripts/test_campaign_payout_deletion.js

process.env.VERCEL = "1";
process.env.NODE_ENV = "test";
process.env.SUPABASE_URL = process.env.SUPABASE_URL || "https://placeholder-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "mock-service-role-key-for-unit-tests";
require("dotenv").config();
const fs = require("fs");
const path = require("path");

const http = require("http");
const app = require("../server.js");

let pass = 0;
let fail = 0;

function check(name, ok, detail) {
  if (ok) {
    pass++;
    console.log(`[PASS] ${name}`);
  } else {
    fail++;
    console.log(`[FAIL] ${name}${detail ? `\n       -> ${detail}` : ""}`);
  }
}

function request(server, { method = "GET", path, headers = {}, body }) {
  const { port } = server.address();
  const reqHeaders = { ...headers, Connection: "close" };
  if (body) {
    reqHeaders["Content-Length"] = Buffer.byteLength(body);
  }
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, method, path, headers: reqHeaders, agent: false },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      }
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

(async () => {
  console.log("==================================================================");
  console.log("CAMPAIGN LIFECYCLE & PAYOUT-PAID DELETION TEST SUITE");
  console.log("==================================================================\n");

  const server = http.createServer(app).listen(0);
  await new Promise((r) => server.once("listening", r));

  // -------------------------------------------------------------
  // 1. ENDPOINT AUTHENTICATION CHECKS
  // -------------------------------------------------------------
  console.log("--- 1. Protected Endpoints Security ---");
  const unauthEligibility = await request(server, {
    method: "GET",
    path: "/api/creator/campaigns/00000000-0000-0000-0000-000000000000/deletion-eligibility",
  });
  check(
    "Unauthenticated GET /deletion-eligibility returns 401",
    unauthEligibility.status === 401,
    `Status: ${unauthEligibility.status}`
  );

  const unauthRetry = await request(server, {
    method: "POST",
    path: "/api/admin/settlements/retry",
    headers: { "Content-Type": "application/json" },
  });
  check(
    "Unauthenticated POST /api/admin/settlements/retry returns 401",
    unauthRetry.status === 401,
    `Status: ${unauthRetry.status}`
  );

  // -------------------------------------------------------------
  // 2. LIFECYCLE & DELETION ELIGIBILITY ENGINE TESTS
  // -------------------------------------------------------------
  console.log("\n--- 2. verifyCampaignDeletionEligibility Rule Engine ---");
  const verify = app.verifyCampaignDeletionEligibility;
  check("app.verifyCampaignDeletionEligibility is exported function", typeof verify === "function");

  // Mock creator
  const mockCreator = {
    id: "creator_test_123",
    role: "creator",
    stripe_account_id: "acct_test_123",
  };

  // Test Case A: Clean $0 Campaign with no history
  const cleanCampaign = {
    id: "camp_clean_0",
    creator_id: mockCreator.id,
    title: "Clean Campaign",
    status: "Draft",
    raised_amount: 0,
    backers_count: 0,
    review_note: null,
  };
  const resA = await verify(cleanCampaign, mockCreator, {
    payments: [],
    transactions: [],
    payouts: [],
  });
  check("Clean $0 campaign is immediately eligible for deletion", resA.eligible === true);
  check("Clean campaign has correct label", resA.financialStatusLabel === "No financial activity");

  // Test Case B: Active/Open Campaign with contributions ($1000 raised)
  const activeFundedCamp = {
    id: "camp_active_funded",
    creator_id: mockCreator.id,
    title: "Live Active Campaign",
    status: "Active",
    raised_amount: 1000,
    backers_count: 10,
    review_note: null,
  };
  const resB = await verify(activeFundedCamp, mockCreator, {
    payments: [{ id: "p1", status: "succeeded", amount: 1000 }],
    transactions: [{ id: "t1", status: "succeeded", net_amount: 1000 }],
    payouts: [],
  });
  check("Active funded campaign is blocked from deletion", resB.eligible === false);
  check(
    "Active funded campaign returns CAMPAIGN_NOT_CLOSED or CAMPAIGN_HAS_CONTRIBUTIONS",
    resB.blockReason === "CAMPAIGN_NOT_CLOSED" || resB.blockReason === "CAMPAIGN_HAS_CONTRIBUTIONS"
  );

  // Test Case C: Closed campaign, but Settlement/Transfer is Pending
  const closedTransferPendingCamp = {
    id: "camp_closed_transfer_pending",
    creator_id: mockCreator.id,
    title: "Closed Campaign Transfer Pending",
    status: "Closed",
    raised_amount: 500,
    backers_count: 5,
    review_note: null,
  };
  const resC = await verify(closedTransferPendingCamp, mockCreator, {
    payments: [{ id: "p2", status: "succeeded", amount: 500 }],
    transactions: [{ id: "t2", status: "succeeded", net_amount: 500 }],
    payouts: [
      {
        id: "pay_1",
        campaign_id: "camp_closed_transfer_pending",
        status: "pending",
        stripe_transfer_id: null,
        stripe_transfer_status: "pending",
        paid_at: null,
      },
    ],
  });
  check("Closed campaign with transfer pending is blocked", resC.eligible === false);
  check("Blocked reason is TRANSFER_PENDING", resC.blockReason === "TRANSFER_PENDING");
  check("Lifecycle stage is TRANSFER_PENDING", resC.lifecycleStage === "TRANSFER_PENDING");

  // Test Case D1: Closed campaign, funds reached creator Stripe account (TRANSFER_PAID)
  const closedTransferPaidCamp = {
    id: "camp_closed_transfer_paid",
    creator_id: mockCreator.id,
    title: "Closed Campaign Transferred to Stripe",
    status: "Closed",
    raised_amount: 1100,
    backers_count: 11,
    review_note: null,
  };
  const resD1 = await verify(closedTransferPaidCamp, mockCreator, {
    payments: [{ id: "p3_a", status: "succeeded", amount: 1100 }],
    transactions: [{ id: "t3_a", status: "succeeded", net_amount: 1100 }],
    payouts: [
      {
        id: "pay_2_a",
        campaign_id: "camp_closed_transfer_paid",
        status: "transferred_to_stripe",
        stripe_transfer_id: "tr_test_transferred_123",
        stripe_transfer_status: "paid",
        paid_at: null,
      },
    ],
  });
  check("Closed campaign with transfer paid is blocked", resD1.eligible === false);
  check("Blocked reason is TRANSFER_PAID", resD1.blockReason === "TRANSFER_PAID");
  check("Lifecycle stage is TRANSFER_PAID", resD1.lifecycleStage === "TRANSFER_PAID");
  check("Financial label is Transferred to Stripe", resD1.financialStatusLabel === "Transferred to Stripe");

  // Test Case D2: Closed campaign, Stripe bank payout is in transit/pending (PAYOUT_PENDING)
  const closedPayoutPendingCamp = {
    id: "camp_closed_payout_pending",
    creator_id: mockCreator.id,
    title: "Closed Campaign Payout Pending",
    status: "Closed",
    raised_amount: 1200,
    backers_count: 12,
    review_note: null,
  };
  const resD2 = await verify(closedPayoutPendingCamp, mockCreator, {
    payments: [{ id: "p3_b", status: "succeeded", amount: 1200 }],
    transactions: [{ id: "t3_b", status: "succeeded", net_amount: 1200 }],
    payouts: [
      {
        id: "pay_2_b",
        campaign_id: "camp_closed_payout_pending",
        status: "in_transit",
        stripe_transfer_id: "tr_test_payout_pending_123",
        stripe_transfer_status: "paid",
        bank_transfer_reference: "po_test_payout_pending_123",
        paid_at: null,
      },
    ],
  });
  check("Closed campaign with bank payout pending is blocked", resD2.eligible === false);
  check("Blocked reason is PAYOUT_PENDING", resD2.blockReason === "PAYOUT_PENDING");
  check("Lifecycle stage is PAYOUT_PENDING", resD2.lifecycleStage === "PAYOUT_PENDING");
  check("Financial label is Payout pending", resD2.financialStatusLabel === "Payout pending");

  // Test Case E: Closed campaign, Stripe bank payout FAILED
  const closedPayoutFailedCamp = {
    id: "camp_closed_payout_failed",
    creator_id: mockCreator.id,
    title: "Closed Campaign Payout Failed",
    status: "Closed",
    raised_amount: 800,
    backers_count: 8,
    review_note: null,
  };
  const resE = await verify(closedPayoutFailedCamp, mockCreator, {
    payments: [{ id: "p4", status: "succeeded", amount: 800 }],
    transactions: [{ id: "t4", status: "succeeded", net_amount: 800 }],
    payouts: [
      {
        id: "pay_3",
        campaign_id: "camp_closed_payout_failed",
        status: "failed",
        stripe_transfer_id: "tr_test_failed_123",
        stripe_transfer_status: "paid",
        paid_at: null,
      },
    ],
  });
  check("Closed campaign with payout failed is blocked", resE.eligible === false);
  check("Blocked reason is PAYOUT_FAILED", resE.blockReason === "PAYOUT_FAILED");
  check("Lifecycle stage is PAYOUT_FAILED", resE.lifecycleStage === "PAYOUT_FAILED");

  // Test Case F: Closed campaign with unresolved disputes or pending refunds
  const closedDisputeCamp = {
    id: "camp_closed_dispute",
    creator_id: mockCreator.id,
    title: "Closed Campaign Dispute",
    status: "Closed",
    raised_amount: 1500,
    backers_count: 15,
    review_note: null,
  };
  const resF = await verify(closedDisputeCamp, mockCreator, {
    payments: [
      { id: "p5", status: "succeeded", amount: 1500, dispute_status: "needs_response" },
    ],
    transactions: [{ id: "t5", status: "succeeded", net_amount: 1500 }],
    payouts: [
      {
        id: "pay_4",
        campaign_id: "camp_closed_dispute",
        status: "paid",
        stripe_transfer_id: "tr_test_dispute_123",
        paid_at: "2026-10-01T00:00:00Z",
      },
    ],
  });
  check("Closed campaign with dispute is blocked", resF.eligible === false);
  check(
    "Blocked reason indicates dispute or refund pending",
    resF.blockReason === "DISPUTES_OR_REFUNDS_PENDING" || resF.blockReason === "UNRESOLVED_DISPUTES"
  );

  // Test Case G: Closed campaign where Stripe transfer AND bank payout are fully completed (PAYOUT_PAID)
  const closedPayoutPaidCamp = {
    id: "camp_closed_payout_paid",
    creator_id: mockCreator.id,
    title: "Closed Campaign Payout Completed",
    status: "Closed",
    raised_amount: 2500,
    backers_count: 25,
    review_note: null,
  };
  const resG = await verify(closedPayoutPaidCamp, mockCreator, {
    payments: [{ id: "p6", status: "succeeded", amount: 2500 }],
    transactions: [{ id: "t6", status: "succeeded", net_amount: 2500 }],
    payouts: [
      {
        id: "pay_5",
        campaign_id: "camp_closed_payout_paid",
        status: "paid",
        stripe_transfer_id: "tr_test_complete_555",
        stripe_transfer_status: "paid",
        paid_at: "2026-10-05T12:00:00Z",
      },
    ],
  });
  check(
    "Closed campaign with completed Stripe payout is ELIGIBLE for deletion",
    resG.eligible === true
  );
  check("Lifecycle stage is PAYOUT_PAID", resG.lifecycleStage === "PAYOUT_PAID");
  check("Financial status label is Payout completed", resG.financialStatusLabel === "Payout completed");
  check("Has status note confirming completion", resG.statusNote.includes("Payout completed"));

  // Test Case H: Already deleted campaign (review_note === "DELETED_BY_CREATOR")
  const alreadyDeletedCamp = {
    id: "camp_already_deleted",
    creator_id: mockCreator.id,
    title: "Already Deleted Campaign",
    status: "Closed",
    raised_amount: 2500,
    backers_count: 25,
    review_note: "DELETED_BY_CREATOR",
  };
  const resH = await verify(alreadyDeletedCamp, mockCreator, {
    payments: [{ id: "p7", status: "succeeded", amount: 2500 }],
    transactions: [{ id: "t7", status: "succeeded", net_amount: 2500 }],
    payouts: [
      {
        id: "pay_6",
        campaign_id: "camp_already_deleted",
        status: "paid",
        stripe_transfer_id: "tr_test_666",
        paid_at: "2026-10-05T12:00:00Z",
      },
    ],
  });
  check("Already deleted campaign is blocked from deletion", resH.eligible === false);
  check("Blocked reason is CAMPAIGN_ALREADY_DELETED", resH.blockReason === "CAMPAIGN_ALREADY_DELETED");

  // -------------------------------------------------------------
  // 3. SETTLEMENT AUTOMATED RETRY FUNCTIONALITY
  // -------------------------------------------------------------
  console.log("\n--- 3. Settlement Automated Retry System ---");
  check(
    "app.retryPendingCampaignSettlements is exported function",
    typeof app.retryPendingCampaignSettlements === "function"
  );

  // Invoke retryPendingCampaignSettlements in test environment (should handle gracefully)
  try {
    const retryResult = await app.retryPendingCampaignSettlements();
    check(
      "retryPendingCampaignSettlements executes cleanly without throwing",
      retryResult && typeof retryResult === "object"
    );
  } catch (err) {
    check("retryPendingCampaignSettlements execution error", false, err.message);
  }

  // -------------------------------------------------------------
  // 4. FINANCIAL LEDGER PRESERVATION & DELETION DISPATCH
  // -------------------------------------------------------------
  console.log("\n--- 4. Financial Ledger Preservation & Safe Deletion ---");
  const serverCode = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

  check(
    "Funded campaign deletion: soft-archives with DELETED_BY_CREATOR",
    serverCode.includes("recheck.hasFinancialHistory") &&
    serverCode.includes('review_note: "DELETED_BY_CREATOR"') &&
    serverCode.includes('description: "[Campaign deleted by creator]"')
  );

  check(
    "Funded campaign deletion: cover image is deleted from storage and cleared in DB",
    serverCode.includes("storage.from(BUCKET_ACTOR_PHOTOS).remove") &&
    serverCode.includes("cover_image_url: null")
  );

  check(
    "Funded campaign deletion: financial ledgers (payments, transactions, payouts) are never deleted",
    !serverCode.includes('.from("payments").delete()') &&
    !serverCode.includes('.from("payment_transactions").delete()') &&
    !serverCode.includes('.from("campaign_payouts").delete()')
  );

  check(
    "Clean $0 campaign deletion: hard delete executed for clean campaign",
    serverCode.includes("if (recheck.hasFinancialHistory)") &&
    serverCode.includes('.from("campaigns")') &&
    serverCode.includes(".delete()") &&
    serverCode.includes('.eq("id", campaignId)')
  );

  check(
    "Duplicate deletion attempt blocked: CAMPAIGN_ALREADY_DELETED",
    serverCode.includes("CAMPAIGN_ALREADY_DELETED")
  );

  // -------------------------------------------------------------
  // 5. FRONTEND INTEGRATION & CLIENT-SIDE SAFETY
  // -------------------------------------------------------------
  console.log("\n--- 5. Frontend Integration & Client-Side Safety ---");
  const frontendCode = fs.readFileSync(
    path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/campaigns/page.tsx"),
    "utf8"
  );

  check(
    "Frontend queries backend /deletion-eligibility endpoint",
    frontendCode.includes("/deletion-eligibility")
  );

  check(
    "Frontend displays financial status labels (Settlement in progress, Transferred to Stripe, Payout pending, Payout completed, Payout failed)",
    frontendCode.includes("Settlement in progress") &&
    frontendCode.includes("Transferred to Stripe") &&
    frontendCode.includes("Payout pending") &&
    frontendCode.includes("Payout completed") &&
    frontendCode.includes("Payout failed")
  );

  check(
    "Frontend gates Delete action on backend eligibility and explains why unavailable",
    frontendCode.includes("eligibility?.eligible") &&
    frontendCode.includes("Delete Unavailable")
  );

  check(
    "Frontend filters out soft-deleted campaigns from view",
    frontendCode.includes('c.review_note !== "DELETED_BY_CREATOR"')
  );

  // -------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------
  console.log("\n==================================================================");
  console.log(`TOTAL TESTS: ${pass + fail} | PASSED: ${pass} | FAILED: ${fail}`);
  console.log("==================================================================");

  server.close();
  process.exit(fail > 0 ? 1 : 0);
})();
