// ==============================================================================
// TEST SUITE: LIVE STRIPE SANDBOX CONNECT END-TO-END FLOW
// Tests actual Stripe API calls using test credentials in .env
// ==============================================================================

const assert = require("assert");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const Stripe = require("stripe");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2026-07-29.dahlia" });

async function runLiveSandboxTest() {
  console.log("==================================================================");
  console.log("RUNNING LIVE STRIPE SANDBOX CONNECT END-TO-END VALIDATION");
  console.log("==================================================================\n");

  let createdAccountId = null;

  // 1. Create Standard Connected Account
  console.log("Step 1: Creating Standard Connected Account via live Stripe API...");
  try {
    let account;
    try {
      account = await stripe.accounts.create({
        type: "standard",
        email: `test_creator_${Date.now()}@arishu.com`,
      });
    } catch (v1Err) {
      if (stripe.v2?.core?.accounts) {
        account = await stripe.v2.core.accounts.create({
          contact_email: `test_creator_${Date.now()}@arishu.com`,
          display_name: "Arishu Films Test Creator",
          identity: { country: "US" },
          dashboard: "full",
          defaults: {
            responsibilities: {
              losses_collector: "stripe",
              fees_collector: "stripe",
            },
          },
          configuration: {
            merchant: {
              capabilities: {
                card_payments: { requested: true },
              },
            },
          },
        });
      } else {
        throw v1Err;
      }
    }

    assert(account && account.id, "Stripe must return an account object with an ID");
    createdAccountId = account.id;
    console.log(`[PASS] Step 1: Standard Account Created -> ${createdAccountId}\n`);
  } catch (err) {
    console.error(`[FAIL] Step 1: Failed to create Standard account:`, err.message);
    process.exit(1);
  }

  // 2. Create Stripe-hosted AccountLink for Onboarding
  console.log("Step 2: Generating Stripe-Hosted AccountLink...");
  try {
    const accountLink = await stripe.accountLinks.create({
      account: createdAccountId,
      refresh_url: "http://localhost:3000/creator?stripe_connect=refresh",
      return_url: "http://localhost:3000/creator?stripe_connect=return",
      type: "account_onboarding",
    });

    assert(accountLink && accountLink.url, "Stripe must return an onboarding URL");
    assert(accountLink.url.includes("connect.stripe.com/setup/s/"), "Onboarding URL must point to Stripe-hosted setup");
    console.log(`[PASS] Step 2: AccountLink Created -> ${accountLink.url}\n`);
  } catch (err) {
    console.error(`[FAIL] Step 2: Failed to create account link:`, err.message);
    process.exit(1);
  }

  // 3. Retrieve Live Account Status
  console.log("Step 3: Retrieving Live Account Status...");
  try {
    const retrieved = await stripe.accounts.retrieve(createdAccountId);
    assert.strictEqual(retrieved.id, createdAccountId);
    console.log(`[PASS] Step 3: Retrieved live account state:`);
    console.log(`       - details_submitted: ${retrieved.details_submitted}`);
    console.log(`       - charges_enabled:   ${retrieved.charges_enabled}`);
    console.log(`       - payouts_enabled:   ${retrieved.payouts_enabled}\n`);
  } catch (err) {
    console.error(`[FAIL] Step 3: Failed to retrieve account:`, err.message);
    process.exit(1);
  }

  // 4. Test Webhook Signature Construction
  console.log("Step 4: Testing Webhook Signature Construction & Parsing...");
  try {
    const payload = JSON.stringify({
      id: `evt_test_${Date.now()}`,
      object: "event",
      type: "account.updated",
      data: {
        object: {
          id: createdAccountId,
          details_submitted: false,
          charges_enabled: false,
          payouts_enabled: false,
        },
      },
    });

    const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET || process.env.STRIPE_PLATFORM_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET || "whsec_test";
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
      timestamp,
    });

    const parsedEvent = stripe.webhooks.constructEvent(
      payload,
      signature,
      webhookSecret
    );

    assert.strictEqual(parsedEvent.type, "account.updated");
    assert.strictEqual(parsedEvent.data.object.id, createdAccountId);
    console.log(`[PASS] Step 4: Webhook signature verified and event parsed successfully\n`);
  } catch (err) {
    console.error(`[FAIL] Step 4: Webhook test failed:`, err.message);
    process.exit(1);
  }

  console.log("==================================================================");
  console.log("ALL LIVE STRIPE SANDBOX API TESTS PASSED SUCCESSFULLY (100%)");
  console.log("==================================================================");
}

runLiveSandboxTest().catch((err) => {
  console.error("Live test suite crashed:", err);
  process.exit(1);
});
