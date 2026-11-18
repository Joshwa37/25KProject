/**
 * test_fail_closed_pending_payment_guard.js
 *
 * Regression test suite for campaign deletion pending payment guard:
 * 1. Fail closed on missing created_at timestamp (blocks deletion)
 * 2. Fail closed on invalid / NaN date string (blocks deletion)
 * 3. Fail closed on future timestamp (clock skew, blocks deletion)
 * 4. Legitimate active Checkout session (<24 hours old) is NEVER ignored (blocks deletion)
 * 5. Active Stripe PaymentIntent is NEVER ignored regardless of age (blocks deletion)
 * 6. Stale abandoned draft (>24 hours old, no payment intent) correctly permits deletion of $0 campaign
 */

const assert = require("assert");

let passed = 0;
let failed = 0;

function logPass(name, detail) {
  passed++;
  console.log(`[PASS] ${name}`);
  if (detail) console.log(`       -> ${detail}`);
}

function logFail(name, err) {
  failed++;
  console.error(`[FAIL] ${name}`);
  console.error(`       -> ${err.message || err}`);
}

// Logic copied verbatim from backend/server.js
const isPendingPaymentActive = (row) => {
  if (!row) return false;

  // Any pending row with an active Stripe PaymentIntent is actively clearing or authorizing
  if (row.stripe_payment_intent_id) {
    return true;
  }

  // Fail closed: Missing creation timestamp cannot be verified as expired
  if (!row.created_at) {
    return true;
  }

  const createdTime = new Date(row.created_at).getTime();
  // Fail closed: Invalid or unparseable timestamp cannot be verified as expired
  if (isNaN(createdTime) || createdTime <= 0) {
    return true;
  }

  // Stripe Checkout Sessions remain valid for up to 24 hours (86,400s)
  const STRIPE_CHECKOUT_MAX_LIFETIME_MS = 24 * 60 * 60 * 1000;
  const ageMs = Date.now() - createdTime;

  // Fail closed if timestamp is in the future (clock skew)
  if (ageMs < 0) {
    return true;
  }

  // Only abandoned drafts older than the full 24-hour Checkout Session window without payment intent are stale
  return ageMs < STRIPE_CHECKOUT_MAX_LIFETIME_MS;
};

async function runTestSuite() {
  console.log("==================================================================");
  console.log("REGRESSION SUITE: FAIL-CLOSED PENDING PAYMENT & DELETION GUARD");
  console.log("==================================================================\n");

  const now = Date.now();

  // Test 1: Active PaymentIntent
  try {
    const activePI = {
      id: "txn_1",
      status: "pending",
      stripe_payment_intent_id: "pi_active_123",
      created_at: new Date(now - 48 * 3600 * 1000).toISOString(), // 48h old
    };
    assert.strictEqual(isPendingPaymentActive(activePI), true);
    logPass("Active PaymentIntent is NEVER ignored regardless of age", "Treated as active (blocks deletion)");
  } catch (err) {
    logFail("Active PaymentIntent check", err);
  }

  // Test 2: Active Checkout Session (3 hours old)
  try {
    const activeCheckout = {
      id: "txn_2",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: new Date(now - 3 * 3600 * 1000).toISOString(), // 3h old (< 24h)
    };
    assert.strictEqual(isPendingPaymentActive(activeCheckout), true);
    logPass("Checkout Session within 24-hour window is protected", "Treated as active (blocks deletion)");
  } catch (err) {
    logFail("Active Checkout Session check", err);
  }

  // Test 3: Active Checkout Session (23 hours old)
  try {
    const almostExpiredCheckout = {
      id: "txn_3",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: new Date(now - 23 * 3600 * 1000).toISOString(), // 23h old (< 24h)
    };
    assert.strictEqual(isPendingPaymentActive(almostExpiredCheckout), true);
    logPass("Checkout Session at 23 hours is protected", "Treated as active (blocks deletion)");
  } catch (err) {
    logFail("23-hour Checkout Session check", err);
  }

  // Test 4: Missing Timestamp (Fail Closed)
  try {
    const missingDate = {
      id: "txn_4",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: null,
    };
    assert.strictEqual(isPendingPaymentActive(missingDate), true);
    logPass("Missing created_at timestamp fails closed", "Assumed active; cannot be unsafely deleted");
  } catch (err) {
    logFail("Missing timestamp check", err);
  }

  // Test 5: Invalid Date String (Fail Closed)
  try {
    const invalidDate = {
      id: "txn_5",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: "not-a-valid-date-string",
    };
    assert.strictEqual(isPendingPaymentActive(invalidDate), true);
    logPass("Invalid / unparseable timestamp fails closed", "Assumed active; cannot be unsafely deleted");
  } catch (err) {
    logFail("Invalid timestamp check", err);
  }

  // Test 6: Future Timestamp (Fail Closed)
  try {
    const futureDate = {
      id: "txn_6",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: new Date(now + 3600 * 1000).toISOString(), // 1h in the future
    };
    assert.strictEqual(isPendingPaymentActive(futureDate), true);
    logPass("Future timestamp fails closed", "Assumed active; clock skew protected");
  } catch (err) {
    logFail("Future timestamp check", err);
  }

  // Test 7: Truly Stale Abandoned Draft (>24 hours old, no PaymentIntent)
  try {
    const staleDraft = {
      id: "txn_7",
      status: "pending",
      stripe_payment_intent_id: null,
      created_at: new Date(now - 25 * 3600 * 1000).toISOString(), // 25 hours old (> 24h)
    };
    assert.strictEqual(isPendingPaymentActive(staleDraft), false);
    logPass("Abandoned draft older than 24 hours recognized as stale", "Permits deletion of closed $0 campaign");
  } catch (err) {
    logFail("Stale draft check", err);
  }

  console.log("\n==================================================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log("==================================================================");

  if (failed > 0) process.exit(1);
}

runTestSuite();
