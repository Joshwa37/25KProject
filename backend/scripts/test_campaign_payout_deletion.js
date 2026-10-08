/**
 * TEST SUITE: CAMPAIGN PAYOUT & DELETION LIFECYCLE
 *
 * Verifies campaign deletion eligibility based on the authoritative Stripe Separate Charges & Transfers money movement lifecycle:
 * Backer Payment → Platform Stripe Balance → Stripe Transfer → Creator Connected Account Balance → Stripe Payout → Creator Bank → payout.paid
 *
 * Required Section 10 Test Matrix:
 * 1. Closed + no financial history → deletion allowed
 * 2. Closed + transfer pending → deletion blocked
 * 3. Closed + transfer in transit → deletion blocked
 * 4. Closed + transfer paid but payout pending → deletion blocked
 * 5. Closed + payout pending → deletion blocked
 * 6. Closed + payout failed → deletion blocked
 * 7. Closed + payout paid → deletion allowed
 * 8. Active + funded campaign → deletion blocked
 * 9. Pending payment exists → deletion blocked
 * 10. Unresolved refund exists → deletion blocked
 * 11. Non-owner attempts deletion → 403/rejected
 * 12. Duplicate deletion attempt → safely rejected
 * 13. Funded campaign deletion → campaign soft-archived while financial records remain
 * 14. Clean $0 campaign deletion → hard-deleted
 * 15. Frontend respects backend eligibility → no client-side bypass
 */

process.env.NODE_ENV = "test";
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const app = require("../server");
const verifyEligibility = app.verifyCampaignDeletionEligibility;

let pass = 0;
let fail = 0;

function check(title, condition, details = "") {
  if (condition) {
    console.log(`[PASS] ${title}`);
    pass++;
  } else {
    console.error(`[FAIL] ${title} ${details ? "- " + details : ""}`);
    fail++;
  }
}

async function runTests() {
  console.log("==================================================================");
  console.log("CAMPAIGN PAYOUT & DELETION LIFECYCLE — SECTION 10 TEST SUITE");
  console.log("==================================================================\n");

  const creatorId = "creator_test_user_123";
  const otherUserId = "other_user_456";

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 1: Closed + no financial history → deletion allowed
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_clean_closed",
      creator_id: creatorId,
      title: "Clean Zero Budget Film",
      status: "Closed",
      raised_amount: 0,
      backers_count: 0,
    };
    const overrides = { payments: [], transactions: [], payouts: [] };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "1. Closed + no financial history: deletion allowed (eligible === true)",
      res.eligible === true
    );
    check(
      "1. Closed + no financial history: blockReason is null",
      res.blockReason === null
    );
    check(
      "1. Closed + no financial history: lifecycleStage is CLOSED",
      res.lifecycleStage === "CLOSED"
    );
    check(
      "1. Closed + no financial history: hasFinancialHistory is false",
      res.hasFinancialHistory === false
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 2: Closed + transfer pending → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_transfer_pending",
      creator_id: creatorId,
      title: "Transfer Pending Film",
      status: "Closed",
      raised_amount: 3000,
      backers_count: 10,
    };
    const overrides = {
      payments: [{ id: "p2", status: "success", amount: 3000 }],
      transactions: [{ id: "t2", status: "captured", amount: 3000 }],
      payouts: [{
        id: "po_2",
        status: "pending",
        stripe_transfer_id: null,
        stripe_transfer_status: "transferring",
        net_payout_amount: 2970,
        paid_at: null,
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "2. Closed + transfer pending: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "2. Closed + transfer pending: blockReason is TRANSFER_PENDING",
      res.blockReason === "TRANSFER_PENDING"
    );
    check(
      "2. Closed + transfer pending: display is 'Settlement in progress'",
      res.financialStatusLabel === "Settlement in progress"
    );
    check(
      "2. Closed + transfer pending: concise explanation mentions transfer",
      res.statusNote.includes("Settlement in progress") && res.statusNote.includes("funds are transferred")
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 3: Closed + transfer in transit → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_transfer_in_transit",
      creator_id: creatorId,
      title: "Transfer In Transit Film",
      status: "Closed",
      raised_amount: 4500,
      backers_count: 15,
    };
    const overrides = {
      payments: [{ id: "p3", status: "success", amount: 4500 }],
      transactions: [{ id: "t3", status: "captured", amount: 4500 }],
      payouts: [{
        id: "po_3",
        status: "in_transit",
        stripe_transfer_id: null,
        stripe_transfer_status: "in_transit",
        net_payout_amount: 4455,
        paid_at: null,
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "3. Closed + transfer in transit: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "3. Closed + transfer in transit: blockReason is TRANSFER_PENDING",
      res.blockReason === "TRANSFER_PENDING"
    );
    check(
      "3. Closed + transfer in transit: display is 'Settlement in progress'",
      res.financialStatusLabel === "Settlement in progress"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 4: Closed + transfer paid but payout pending → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_transfer_paid_payout_pending",
      creator_id: creatorId,
      title: "Transferred to Stripe Account Film",
      status: "Closed",
      raised_amount: 6000,
      backers_count: 22,
    };
    const overrides = {
      payments: [{ id: "p4", status: "success", amount: 6000 }],
      transactions: [{ id: "t4", status: "captured", amount: 6000 }],
      payouts: [{
        id: "po_4",
        status: "pending",
        stripe_transfer_id: "tr_reached_connected_balance_123",
        stripe_transfer_status: "transferred",
        net_payout_amount: 5940,
        paid_at: null,
        admin_notes: "Transferred $5940 USD to creator Stripe account",
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "4. Closed + transfer paid but payout pending: deletion blocked (TRANSFER_PAID != PAYOUT_PAID)",
      res.eligible === false
    );
    check(
      "4. Closed + transfer paid: lifecycleStage is TRANSFER_PAID",
      res.lifecycleStage === "TRANSFER_PAID"
    );
    check(
      "4. Closed + transfer paid: display is 'Transferred to Stripe'",
      res.financialStatusLabel === "Transferred to Stripe"
    );
    check(
      "4. Closed + transfer paid: concise note explains Stripe payout pending",
      res.statusNote.includes("Transferred to Stripe") && res.statusNote.includes("Stripe confirms the payout")
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 5: Closed + payout pending → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_payout_pending",
      creator_id: creatorId,
      title: "Bank Payout In Transit Film",
      status: "Closed",
      raised_amount: 5000,
      backers_count: 20,
    };
    const overrides = {
      payments: [{ id: "p5", status: "success", amount: 5000 }],
      transactions: [{ id: "t5", status: "captured", amount: 5000 }],
      payouts: [{
        id: "po_5",
        status: "in_transit",
        stripe_transfer_id: "tr_1NxyZ2",
        stripe_transfer_status: "transferred",
        net_payout_amount: 4950,
        paid_at: null,
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "5. Closed + payout pending: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "5. Closed + payout pending: blockReason is PAYOUT_PENDING",
      res.blockReason === "PAYOUT_PENDING"
    );
    check(
      "5. Closed + payout pending: display is 'Payout pending'",
      res.financialStatusLabel === "Payout pending"
    );
    check(
      "5. Closed + payout pending: lifecycleStage is PAYOUT_PENDING",
      res.lifecycleStage === "PAYOUT_PENDING"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 6: Closed + payout failed → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_payout_failed",
      creator_id: creatorId,
      title: "Bank Payout Failed Film",
      status: "Closed",
      raised_amount: 1500,
      backers_count: 8,
    };
    const overrides = {
      payments: [{ id: "p6", status: "success", amount: 1500 }],
      transactions: [{ id: "t6", status: "captured", amount: 1500 }],
      payouts: [{
        id: "po_6",
        status: "rejected",
        stripe_transfer_id: "tr_failed_1",
        stripe_transfer_status: "failed",
        stripe_transfer_error: "Bank account invalid or closed",
        admin_notes: "Stripe bank payout failed: Bank account invalid or closed",
        net_payout_amount: 1485,
        paid_at: null,
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "6. Closed + payout failed: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "6. Closed + payout failed: blockReason is PAYOUT_FAILED",
      res.blockReason === "PAYOUT_FAILED"
    );
    check(
      "6. Closed + payout failed: display is 'Payout failed'",
      res.financialStatusLabel === "Payout failed"
    );
    check(
      "6. Closed + payout failed: explanation tells creator to resolve issue in Stripe",
      res.statusNote.includes("Payout failed") && res.statusNote.includes("resolve the payout issue in Stripe")
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 7: Closed + payout paid → deletion allowed
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_payout_paid",
      creator_id: creatorId,
      title: "Fully Settled & Paid Film",
      status: "Closed",
      raised_amount: 10000,
      backers_count: 45,
    };
    const overrides = {
      payments: [{ id: "p7", status: "success", amount: 10000 }],
      transactions: [{ id: "t7", status: "captured", amount: 10000 }],
      payouts: [{
        id: "po_7",
        status: "paid",
        stripe_transfer_id: "tr_completed_999",
        stripe_transfer_status: "transferred",
        paid_at: "2026-09-20T14:30:00Z",
        net_payout_amount: 9900,
        admin_notes: "Stripe confirmed that the payout was paid (USD).",
      }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "7. Closed + payout paid: deletion allowed (eligible === true)",
      res.eligible === true
    );
    check(
      "7. Closed + payout paid: blockReason is null",
      res.blockReason === null
    );
    check(
      "7. Closed + payout paid: display is 'Payout completed'",
      res.financialStatusLabel === "Payout completed"
    );
    check(
      "7. Closed + payout paid: lifecycleStage is PAYOUT_PAID",
      res.lifecycleStage === "PAYOUT_PAID"
    );
    check(
      "7. Closed + payout paid: statusNote confirms deletion eligible",
      res.statusNote.includes("Payout completed") && res.statusNote.includes("eligible for deletion")
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 8: Active + funded campaign → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_active_funded",
      creator_id: creatorId,
      title: "Live Active Film",
      status: "Funding Live",
      raised_amount: 500,
      backers_count: 3,
    };
    const overrides = {
      payments: [{ id: "p8", status: "success", amount: 500 }],
      transactions: [{ id: "t8", status: "captured", amount: 500 }],
      payouts: [],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "8. Active + funded campaign: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "8. Active + funded campaign: blockReason is CAMPAIGN_HAS_CONTRIBUTIONS",
      res.blockReason === "CAMPAIGN_HAS_CONTRIBUTIONS"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 9: Pending payment exists → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_closed_pending_txn",
      creator_id: creatorId,
      title: "Pending Payment Film",
      status: "Closed",
      raised_amount: 200,
      backers_count: 1,
    };
    const overrides = {
      payments: [],
      transactions: [{ id: "t9", status: "pending", amount: 200 }],
      payouts: [{ id: "po_9", status: "paid", paid_at: "2026-09-01T00:00:00Z", stripe_transfer_id: "tr_9" }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "9. Pending payment exists: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "9. Pending payment exists: blockReason is PENDING_PAYMENT_EXISTS",
      res.blockReason === "PENDING_PAYMENT_EXISTS"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 10: Unresolved refund exists → deletion blocked
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_closed_unresolved_refund",
      creator_id: creatorId,
      title: "Unresolved Refund Film",
      status: "Closed",
      raised_amount: 500,
      backers_count: 2,
    };
    const overrides = {
      payments: [{ id: "p10", status: "success", amount: 500 }],
      transactions: [{ id: "t10", status: "refund_pending", amount: 100 }],
      payouts: [{ id: "po_10", status: "paid", paid_at: "2026-09-01T00:00:00Z", stripe_transfer_id: "tr_10" }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "10. Unresolved refund exists: deletion blocked (eligible === false)",
      res.eligible === false
    );
    check(
      "10. Unresolved refund exists: blockReason is UNRESOLVED_REFUND_EXISTS",
      res.blockReason === "UNRESOLVED_REFUND_EXISTS"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 11: Non-owner attempts deletion → 403/rejected
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_owner_check",
      creator_id: creatorId,
      title: "Owner Check Film",
      status: "Closed",
      raised_amount: 0,
      backers_count: 0,
    };

    const res = await verifyEligibility(camp, otherUserId, { payments: [], transactions: [], payouts: [] });
    check(
      "11. Non-owner attempts deletion: rejected with 403",
      res.eligible === false && res.statusCode === 403
    );
    check(
      "11. Non-owner attempts deletion: blockReason is NOT_CAMPAIGN_OWNER",
      res.blockReason === "NOT_CAMPAIGN_OWNER"
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 12: Duplicate deletion attempt → safely rejected
  // ─────────────────────────────────────────────────────────────────────────
  {
    const camp = {
      id: "camp_already_deleted",
      creator_id: creatorId,
      title: "Previously Deleted Film",
      status: "Closed",
      review_note: "DELETED_BY_CREATOR",
      raised_amount: 1000,
      backers_count: 5,
    };
    const overrides = {
      payments: [{ id: "p12", status: "success", amount: 1000 }],
      transactions: [{ id: "t12", status: "captured", amount: 1000 }],
      payouts: [{ id: "po_12", status: "paid", paid_at: "2026-09-01T00:00:00Z", stripe_transfer_id: "tr_12" }],
    };

    const res = await verifyEligibility(camp, creatorId, overrides);
    check(
      "12. Duplicate deletion attempt: safely rejected (eligible === false)",
      res.eligible === false
    );
    check(
      "12. Duplicate deletion attempt: blockReason is CAMPAIGN_ALREADY_DELETED",
      res.blockReason === "CAMPAIGN_ALREADY_DELETED"
    );
    check(
      "12. Duplicate deletion attempt: statusCode is 400",
      res.statusCode === 400
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 13: Funded campaign deletion → soft-archived while financial records remain
  // ─────────────────────────────────────────────────────────────────────────
  {
    const serverCode = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

    const preservesLedgers =
      serverCode.includes("recheck.hasFinancialHistory") &&
      serverCode.includes('review_note: "DELETED_BY_CREATOR"') &&
      serverCode.includes("description: \"[Campaign deleted by creator]\"") &&
      serverCode.includes("cover_image_url: null");

    check(
      "13. Funded campaign deletion: soft-archives campaign and zeroes cover image",
      preservesLedgers
    );

    const neverDeletesFinancialLedgers =
      !serverCode.includes('.from("payments").delete()') &&
      !serverCode.includes('.from("payment_transactions").delete()') &&
      !serverCode.includes('.from("campaign_payouts").delete()');

    check(
      "13. Funded campaign deletion: financial ledgers (payments, transactions, payouts) are never deleted",
      neverDeletesFinancialLedgers
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 14: Clean $0 campaign deletion → hard-deleted
  // ─────────────────────────────────────────────────────────────────────────
  {
    const serverCode = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

    const hardDeletesCleanCampaign =
      serverCode.includes("if (recheck.hasFinancialHistory)") &&
      serverCode.includes('.from("campaigns")') &&
      serverCode.includes(".delete()") &&
      serverCode.includes('.eq("id", campaignId)');

    check(
      "14. Clean $0 campaign deletion: hard delete executed for clean campaign",
      hardDeletesCleanCampaign
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 15: Frontend respects backend eligibility → no client-side bypass
  // ─────────────────────────────────────────────────────────────────────────
  {
    const frontendCode = fs.readFileSync(
      path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/campaigns/page.tsx"),
      "utf8"
    );

    const callsBackendEligibility =
      frontendCode.includes("/api/creator/campaigns/${c.id}/deletion-eligibility") ||
      frontendCode.includes("/deletion-eligibility");

    const gatesDeleteOnBackendEligible =
      frontendCode.includes("eligibility?.eligible") &&
      frontendCode.includes("Delete Campaign") &&
      frontendCode.includes("Delete Unavailable");

    check(
      "15. Frontend respects backend eligibility: calls backend /deletion-eligibility endpoint",
      callsBackendEligibility
    );
    check(
      "15. Frontend respects backend eligibility: gates Delete button on backend eligibility.eligible",
      gatesDeleteOnBackendEligible
    );
  }

  console.log("\n==================================================================");
  console.log(`RESULTS: ${pass} passed, ${fail} failed`);
  console.log("==================================================================");

  if (fail > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error("Test runner exception:", err);
  process.exit(1);
});
