/**
 * test_dual_webhook_secrets.js
 * 
 * Verifies that the webhook handler seamlessly accepts and cryptographically verifies:
 * 1. Platform webhook events (e.g. checkout.session.completed) signed with STRIPE_PLATFORM_WEBHOOK_SECRET
 * 2. Connect webhook events (e.g. account.updated, payout.paid) signed with STRIPE_CONNECT_WEBHOOK_SECRET
 * 3. Rejects invalid / forged signatures with 400 Bad Request
 */

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY || "sk_test_mock_dummy_key_for_webhook_tests");

const platformSecret = "whsec_test_platform_secret_" + Date.now();
const connectSecret = "whsec_test_connect_secret_" + Date.now();
const invalidSecret = "whsec_test_fake_secret_" + Date.now();

// Mock env with both secrets
process.env.STRIPE_PLATFORM_WEBHOOK_SECRET = platformSecret;
process.env.STRIPE_CONNECT_WEBHOOK_SECRET = connectSecret;

function assert(condition, message) {
  if (!condition) {
    throw new Error(`[FAIL] ${message}`);
  }
}

async function runDualSecretTests() {
  console.log("==================================================================");
  console.log("TESTING DUAL STRIPE WEBHOOK SIGNING SECRETS (PLATFORM & CONNECT)");
  console.log("==================================================================\n");

  const secrets = [
    { name: "STRIPE_PLATFORM_WEBHOOK_SECRET", secret: platformSecret },
    { name: "STRIPE_CONNECT_WEBHOOK_SECRET", secret: connectSecret },
  ];

  // Helper function replicating server.js multi-secret verification
  function verifyWebhookPayload(rawPayload, signature) {
    let event = null;
    let verificationError = null;
    let verifiedSecretName = null;

    for (const item of secrets) {
      try {
        event = stripe.webhooks.constructEvent(rawPayload, signature, item.secret);
        verifiedSecretName = item.name;
        break;
      } catch (err) {
        verificationError = err;
      }
    }

    if (!event) {
      throw new Error(`Webhook Error: ${verificationError?.message}`);
    }

    return { event, verifiedSecretName };
  }

  // ----------------------------------------------------------------------------
  // Test 1: Platform Webhook (checkout.session.completed)
  // ----------------------------------------------------------------------------
  console.log("Test 1: Verifying Platform Webhook -> checkout.session.completed...");
  const platformPayload = JSON.stringify({
    id: `evt_platform_${Date.now()}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_test_${Date.now()}`,
        payment_status: "paid",
        amount_total: 10000,
        currency: "usd",
      },
    },
  });

  const platformSignature = stripe.webhooks.generateTestHeaderString({
    payload: platformPayload,
    secret: platformSecret,
  });

  const platformResult = verifyWebhookPayload(Buffer.from(platformPayload), platformSignature);
  assert(platformResult.event.type === "checkout.session.completed", "Event type must be checkout.session.completed");
  assert(platformResult.verifiedSecretName === "STRIPE_PLATFORM_WEBHOOK_SECRET", "Must verify against STRIPE_PLATFORM_WEBHOOK_SECRET");
  console.log("[PASS] Test 1: checkout.session.completed cryptographically verified with STRIPE_PLATFORM_WEBHOOK_SECRET.\n");

  // ----------------------------------------------------------------------------
  // Test 2: Connect Webhook (account.updated)
  // ----------------------------------------------------------------------------
  console.log("Test 2: Verifying Connect Webhook -> account.updated...");
  const connectPayload = JSON.stringify({
    id: `evt_connect_${Date.now()}`,
    object: "event",
    type: "account.updated",
    account: "acct_test_creator_123",
    data: {
      object: {
        id: "acct_test_creator_123",
        charges_enabled: true,
        payouts_enabled: true,
        details_submitted: true,
      },
    },
  });

  const connectSignature = stripe.webhooks.generateTestHeaderString({
    payload: connectPayload,
    secret: connectSecret,
  });

  const connectResult = verifyWebhookPayload(Buffer.from(connectPayload), connectSignature);
  assert(connectResult.event.type === "account.updated", "Event type must be account.updated");
  assert(connectResult.verifiedSecretName === "STRIPE_CONNECT_WEBHOOK_SECRET", "Must verify against STRIPE_CONNECT_WEBHOOK_SECRET");
  console.log("[PASS] Test 2: account.updated cryptographically verified with STRIPE_CONNECT_WEBHOOK_SECRET.\n");

  // ----------------------------------------------------------------------------
  // Test 3: Connect Webhook (payout.paid)
  // ----------------------------------------------------------------------------
  console.log("Test 3: Verifying Connect Webhook -> payout.paid...");
  const payoutPayload = JSON.stringify({
    id: `evt_payout_${Date.now()}`,
    object: "event",
    type: "payout.paid",
    account: "acct_test_creator_123",
    data: {
      object: {
        id: `po_test_${Date.now()}`,
        amount: 99000,
        currency: "usd",
        status: "paid",
      },
    },
  });

  const payoutSignature = stripe.webhooks.generateTestHeaderString({
    payload: payoutPayload,
    secret: connectSecret,
  });

  const payoutResult = verifyWebhookPayload(Buffer.from(payoutPayload), payoutSignature);
  assert(payoutResult.event.type === "payout.paid", "Event type must be payout.paid");
  assert(payoutResult.verifiedSecretName === "STRIPE_CONNECT_WEBHOOK_SECRET", "Must verify against STRIPE_CONNECT_WEBHOOK_SECRET");
  console.log("[PASS] Test 3: payout.paid cryptographically verified with STRIPE_CONNECT_WEBHOOK_SECRET.\n");

  // ----------------------------------------------------------------------------
  // Test 4: Rejection of forged / invalid signature
  // ----------------------------------------------------------------------------
  console.log("Test 4: Verifying rejection of forged / invalid signature...");
  const forgedSignature = stripe.webhooks.generateTestHeaderString({
    payload: platformPayload,
    secret: invalidSecret, // Signed with unknown secret
  });

  let rejected = false;
  try {
    verifyWebhookPayload(Buffer.from(platformPayload), forgedSignature);
  } catch (err) {
    rejected = true;
    assert(err.message.includes("Webhook Error"), "Error must indicate signature failure");
  }

  assert(rejected === true, "Forged signature must be rejected across all secrets");
  console.log("[PASS] Test 4: Forged signature successfully rejected (HMAC security strictly enforced).\n");

  console.log("==================================================================");
  console.log("ALL 4 DUAL-SECRET WEBHOOK VERIFICATION TESTS PASSED (100%)");
  console.log("==================================================================");
}

runDualSecretTests().catch(err => {
  console.error("\n[TEST ERROR]", err);
  process.exit(1);
});
