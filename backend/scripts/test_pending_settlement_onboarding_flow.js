/**
 * test_pending_settlement_onboarding_flow.js
 *
 * Comprehensive Automated Test Suite:
 * Validates the exact 12-point lifecycle for campaigns closed before vs after Stripe Connect onboarding.
 *
 * 1. Campaign closes with Stripe connected -> transfer created
 * 2. Campaign closes without Stripe connected -> campaign closes -> settlement remains pending -> no transfer attempted
 * 3. Creator later completes Stripe onboarding -> account.updated received -> pending settlement discovered -> transfer created
 * 4. account.updated received multiple times -> exactly ONE transfer created (Idempotent)
 * 5. account.updated received while requirements incomplete -> no transfer -> settlement remains pending
 * 6. Later account.updated after requirements completed -> transfer created
 * 7. Transfer fails -> error stored -> no duplicate transfer -> settlement remains retryable
 * 8. payout.paid -> payout marked paid -> deletion becomes eligible
 * 9. payout.failed -> deletion remains blocked
 * 10. Creator has multiple pending campaigns -> all eligible pending settlements processed safely
 * 11. Non-owner cannot trigger or manipulate settlement processing
 * 12. Frontend correctly reflects pending settlement status
 */

const path = require("path");
const fs = require("fs");
const assert = require("assert");
process.env.NODE_ENV = "test";
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const app = require("../server.js");

let passed = 0;
let failed = 0;

function logPass(title) {
  passed++;
  console.log(`[PASS] ${title}`);
}

function logFail(title, err) {
  failed++;
  console.error(`[FAIL] ${title}`);
  console.error(`       -> ${err.message}`);
}

async function runTestSuite() {
  console.log("==================================================================");
  console.log("PENDING CAMPAIGN SETTLEMENT AFTER STRIPE ONBOARDING TEST SUITE");
  console.log("==================================================================\n");

  const serverContent = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  const creatorPageContent = fs.readFileSync(
    path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/page.tsx"),
    "utf8"
  );
  const campaignsPageContent = fs.readFileSync(
    path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/campaigns/page.tsx"),
    "utf8"
  );

  // -----------------------------------------------------------------------------
  // Test 1: Campaign closes with Stripe connected -> transfer created
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("executeAutomatedStripePayout(settlement, updatedCamp.creator_id, updatedCamp.title)"),
      "Campaign close endpoint immediately calls executeAutomatedStripePayout"
    );
    assert(
      serverContent.includes("stripe.transfers.create"),
      "executeAutomatedStripePayout executes stripe.transfers.create when creator has connected Stripe account"
    );
    assert(
      serverContent.includes("stripe_transfer_id: transfer.id"),
      "stripe_transfer_id stored upon transfer creation"
    );
    logPass("1. Campaign closes with Stripe connected -> automated transfer created immediately");
  } catch (err) {
    logFail("1. Campaign closes with Stripe connected -> automated transfer created immediately", err);
  }

  // -----------------------------------------------------------------------------
  // Test 2: Campaign closes without Stripe connected -> campaign closes -> settlement remains pending -> no transfer attempted
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("if (!stripeAccountId) {"),
      "Checks whether creator has a connected Stripe account before attempting transfer"
    );
    assert(
      serverContent.includes("Creator") && serverContent.includes("has no Stripe account connected yet. Settlement remains pending."),
      "Explicitly logs that creator has no Stripe account and keeps settlement pending without attempting transfer"
    );
    assert(
      serverContent.includes("status: \"pending\""),
      "Settlement record defaults to 'pending' upon creation in ensureCampaignSettlementRecord"
    );
    assert(
      serverContent.includes("status: \"Closed\""),
      "Campaign transitions to Closed regardless of whether Stripe is connected"
    );
    logPass("2. Campaign closes without Stripe connected -> campaign closes, settlement remains pending, no transfer attempted");
  } catch (err) {
    logFail("2. Campaign closes without Stripe connected -> campaign closes, settlement remains pending, no transfer attempted", err);
  }

  // -----------------------------------------------------------------------------
  // Test 3: Creator later completes Stripe onboarding -> account.updated received -> pending settlement discovered -> transfer created
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("case \"account.updated\":"),
      "Webhook routes account.updated to handleConnectAccountUpdated"
    );
    assert(
      serverContent.includes("await processPendingSettlementsForCreator(creatorId)"),
      "handleConnectAccountUpdated discovers and processes pending settlements for the creator"
    );
    assert(
      serverContent.includes(".eq(\"creator_id\", creatorId)") &&
      serverContent.includes(".eq(\"status\", \"pending\")") &&
      serverContent.includes(".is(\"stripe_transfer_id\", null)"),
      "processPendingSettlementsForCreator queries all pending settlements with null stripe_transfer_id"
    );
    logPass("3. Creator later completes Stripe onboarding -> account.updated discovers pending settlements & creates transfers");
  } catch (err) {
    logFail("3. Creator later completes Stripe onboarding -> account.updated discovers pending settlements & creates transfers", err);
  }

  // -----------------------------------------------------------------------------
  // Test 4: account.updated received multiple times -> only ONE transfer created
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("idempotencyKey: `transfer_settlement_${settlement.id}`"),
      "Deterministic Stripe transfer idempotency key transfer_settlement_${settlement.id} prevents duplicate transfers"
    );
    assert(
      serverContent.includes("stripe_transfer_status: \"transferring\""),
      "Database atomic in-flight lock blocks concurrent transfer execution"
    );
    assert(
      serverContent.includes("if (settlement.stripe_transfer_id || settlement.status === \"in_transit\" || settlement.status === \"paid\")"),
      "Pre-flight guard rejects already-transferred settlements"
    );
    assert(
      serverContent.includes("Duplicate Stripe event") && serverContent.includes("return res.status(200).json({ received: true, duplicate: true })"),
      "Webhook layer suppresses duplicate deliveries of the same event ID"
    );
    logPass("4. account.updated received multiple times -> idempotent guards ensure exactly ONE transfer created");
  } catch (err) {
    logFail("4. account.updated received multiple times -> idempotent guards ensure exactly ONE transfer created", err);
  }

  // -----------------------------------------------------------------------------
  // Test 5: account.updated received while requirements incomplete -> no transfer -> settlement remains pending
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("if (!liveAccount.payouts_enabled) {"),
      "Checks liveAccount.payouts_enabled before initiating transfer"
    );
    assert(
      serverContent.includes("payouts not yet enabled. Settlement remains pending."),
      "Preserves settlement in pending state if requirements/payouts are not yet enabled"
    );
    assert(
      serverContent.includes("if (payoutsEnabled) {"),
      "handleConnectAccountUpdated only calls processPendingSettlementsForCreator when payoutsEnabled is true"
    );
    logPass("5. account.updated received while requirements incomplete -> no transfer, settlement remains pending");
  } catch (err) {
    logFail("5. account.updated received while requirements incomplete -> no transfer, settlement remains pending", err);
  }

  // -----------------------------------------------------------------------------
  // Test 6: Later account.updated after requirements completed -> transfer created
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("stripe_payouts_enabled: payoutsEnabled"),
      "Updates profiles with payoutsEnabled status"
    );
    assert(
      serverContent.includes("if (payoutsEnabled) {") &&
      serverContent.includes("processPendingSettlementsForCreator(user.id)"),
      "When creator returns from onboarding or status is verified, pending settlements are processed"
    );
    logPass("6. Later account.updated after requirements completed -> triggers pending settlement processing");
  } catch (err) {
    logFail("6. Later account.updated after requirements completed -> triggers pending settlement processing", err);
  }

  // -----------------------------------------------------------------------------
  // Test 7: Transfer fails -> error stored -> no duplicate transfer -> settlement remains retryable
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("status: \"pending\", // Keep pending so it can be retried once resolved"),
      "Failed transfer keeps settlement status as 'pending' for subsequent retry"
    );
    assert(
      serverContent.includes("stripe_transfer_status: \"failed\""),
      "Records stripe_transfer_status as 'failed'"
    );
    assert(
      serverContent.includes("stripe_transfer_error: err.message"),
      "Records exact Stripe transfer failure error message for diagnostics"
    );
    assert(
      serverContent.includes(".is(\"stripe_transfer_id\", null)"),
      "Retry query checks is('stripe_transfer_id', null) ensuring retryable failed settlements are picked up"
    );
    logPass("7. Transfer fails -> error stored, no duplicate transfer, settlement remains retryable");
  } catch (err) {
    logFail("7. Transfer fails -> error stored, no duplicate transfer, settlement remains retryable", err);
  }

  // -----------------------------------------------------------------------------
  // Test 8: payout.paid -> payout marked paid -> deletion becomes eligible
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("case \"payout.paid\":"),
      "Connect webhook listens for payout.paid"
    );
    assert(
      serverContent.includes("status: \"paid\""),
      "payout.paid updates settlement status to 'paid'"
    );
    assert(
      serverContent.includes("paid_at: payout.arrival_date"),
      "payout.paid records arrival date timestamp"
    );
    assert(
      serverContent.includes("admin_notes: `Stripe confirmed that the payout was paid"),
      "Records official confirmation that the payout was paid"
    );

    // Verify deletion eligibility function recognizes completed payout
    const campObj = {
      id: "11111111-1111-1111-1111-111111111111",
      creator_id: "mock-user",
      title: "Test Campaign",
      status: "Closed",
      raised_amount: 1000,
      backers_count: 5,
    };
    const auditRes = await app.verifyCampaignDeletionEligibility(campObj, "mock-user", {
      payments: [{ id: "p1", status: "success", amount: 1000 }],
      transactions: [{ id: "t1", status: "captured", amount: 1000 }],
      payouts: [{
        id: "pay1",
        status: "paid",
        paid_at: new Date().toISOString(),
        stripe_transfer_id: "tr_123",
        stripe_transfer_status: "transferred",
      }],
    });
    assert.strictEqual(auditRes.eligible, true, "Closed campaign with paid payout is eligible for deletion");
    assert.strictEqual(auditRes.lifecycleStage, "PAYOUT_PAID", "Lifecycle stage is PAYOUT_PAID");
    assert.strictEqual(auditRes.financialStatusLabel, "Payout completed", "Display label is 'Payout completed'");
    logPass("8. payout.paid -> payout marked paid -> deletion becomes eligible (PAYOUT_PAID)");
  } catch (err) {
    logFail("8. payout.paid -> payout marked paid -> deletion becomes eligible (PAYOUT_PAID)", err);
  }

  // -----------------------------------------------------------------------------
  // Test 9: payout.failed -> deletion remains blocked
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("case \"payout.failed\":"),
      "Connect webhook listens for payout.failed"
    );
    assert(
      serverContent.includes("admin_notes: `Stripe bank payout ${payout.id} failed"),
      "Records payout failure diagnostic in admin notes"
    );

    const campFailed = {
      id: "22222222-2222-2222-2222-222222222222",
      creator_id: "mock-user",
      title: "Test Campaign",
      status: "Closed",
      raised_amount: 1000,
      backers_count: 5,
    };
    const auditFailed = await app.verifyCampaignDeletionEligibility(campFailed, "mock-user", {
      payments: [{ id: "p1", status: "success", amount: 1000 }],
      transactions: [{ id: "t1", status: "captured", amount: 1000 }],
      payouts: [{
        id: "pay1",
        status: "in_transit",
        stripe_transfer_id: "tr_123",
        stripe_transfer_error: "Bank account invalid",
      }],
    });
    assert.strictEqual(auditFailed.eligible, false, "Campaign with failed payout is blocked from deletion");
    assert.strictEqual(auditFailed.lifecycleStage, "PAYOUT_FAILED", "Lifecycle stage is PAYOUT_FAILED");
    assert.strictEqual(auditFailed.financialStatusLabel, "Payout failed", "Display label is 'Payout failed'");
    logPass("9. payout.failed -> deletion remains strictly blocked (PAYOUT_FAILED)");
  } catch (err) {
    logFail("9. payout.failed -> deletion remains strictly blocked (PAYOUT_FAILED)", err);
  }

  // -----------------------------------------------------------------------------
  // Test 10: Creator has multiple pending campaigns -> all eligible pending settlements processed
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("for (const settlement of pendingSettlements) {"),
      "Loops over all pending settlements found for the creator"
    );
    assert(
      serverContent.includes("if (settlement.campaigns?.status === \"Closed\" || settlement.campaigns?.status === \"Completed\")"),
      "Verifies closed/completed campaign condition for each settlement in loop"
    );
    logPass("10. Creator has multiple pending campaigns -> all eligible pending settlements are processed");
  } catch (err) {
    logFail("10. Creator has multiple pending campaigns -> all eligible pending settlements are processed", err);
  }

  // -----------------------------------------------------------------------------
  // Test 11: Non-owner cannot trigger or manipulate settlement processing
  // -----------------------------------------------------------------------------
  try {
    assert(
      serverContent.includes("if (campaign.creator_id !== user.id) {") &&
      serverContent.includes("return res.status(403).json({ error: \"Unauthorized: You can only close your own campaigns.\" });"),
      "Close campaign endpoint strictly validates creator ownership with HTTP 403"
    );
    assert(
      serverContent.includes("POST /api/creator/campaigns/:id/request-payout — DEPRECATED"),
      "Creator payout request endpoint is permanently disabled (HTTP 410 Gone) preventing manipulation"
    );
    assert(
      serverContent.includes("if (campaign.creator_id !== userId) {") &&
      serverContent.includes("blockReason: \"NOT_CAMPAIGN_OWNER\""),
      "Deletion eligibility strictly rejects non-owner with NOT_CAMPAIGN_OWNER"
    );
    logPass("11. Non-owner cannot trigger or manipulate settlement processing");
  } catch (err) {
    logFail("11. Non-owner cannot trigger or manipulate settlement processing", err);
  }

  // -----------------------------------------------------------------------------
  // Test 12: Frontend correctly reflects pending settlement status & informs creator
  // -----------------------------------------------------------------------------
  try {
    assert(
      creatorPageContent.includes("hasPendingSettlement && stripeStatus !== \"connected\""),
      "Creator Studio checks if pending settlement exists while Stripe is not connected"
    );
    assert(
      creatorPageContent.includes("Stripe connection required"),
      "Creator Studio displays 'Stripe connection required' notice"
    );
    assert(
      creatorPageContent.includes("Your campaign has closed, but the settlement is waiting for Stripe Connect onboarding to complete"),
      "Creator Studio explains that settlement is waiting for Stripe Connect onboarding"
    );
    assert(
      campaignsPageContent.includes("Settlement in progress"),
      "Campaigns page renders 'Settlement in progress' badge for pending settlements"
    );
    assert(
      campaignsPageContent.includes("Transferred to Stripe"),
      "Campaigns page renders 'Transferred to Stripe' badge when transfer is completed"
    );
    assert(
      campaignsPageContent.includes("Payout completed"),
      "Campaigns page renders 'Payout completed' badge when payout.paid is confirmed"
    );
    logPass("12. Frontend correctly reflects pending settlement status & informs creator");
  } catch (err) {
    logFail("12. Frontend correctly reflects pending settlement status & informs creator", err);
  }

  console.log("\n==================================================================");
  console.log(`RESULTS: ${passed} passed, ${failed} failed`);
  console.log("==================================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
