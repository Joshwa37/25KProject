/**
 * test_stripe_connect_status_sync.js
 *
 * Validates:
 * 1. calculateConnectAccountStatus helper handles fully active accounts (connected)
 * 2. Test-mode accounts with details_submitted or charges_enabled bypass manual KYC verification
 * 3. Specific test accounts 'acct_1UT49LE7ARlmMd6l' and 'acct_1Uc3j1E7AR3Gig1F' (or any test account with pending letterhead/documents)
 *    are classified as 'connected' in test mode instead of trapping the creator in 'action_required'
 * 4. Live accounts with 'eventually_due' requirements are NOT incorrectly marked as 'action_required'
 * 5. Webhook listener actively listens for:
 *    - account.updated
 *    - account.application.authorized
 *    - account.application.deauthorized
 *    - capability.updated
 * 6. Dual webhook route: listens on both /api/payments/stripe/webhook and /api/stripe/webhook with raw body
 * 7. POST /api/stripe/connect/sync endpoint exists and is registered
 * 8. Frontend creator page has Sync Status button on action_required, pending, and not_connected states
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const app = require("../server.js");

let passed = 0;
let total = 0;

function check(name, condition, details = "") {
  total++;
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name} ${details ? "- " + details : ""}`);
  }
}

async function runTests() {
  console.log("==================================================================");
  console.log("RUNNING STRIPE CONNECT STATUS SYNC & WEBHOOK TEST SUITE");
  console.log("==================================================================\n");

  const { calculateConnectAccountStatus } = app;
  assert(typeof calculateConnectAccountStatus === "function", "calculateConnectAccountStatus helper must be exported");

  // 1. Live account fully verified
  const fullyVerifiedLive = {
    id: "acct_live123",
    livemode: true,
    details_submitted: true,
    charges_enabled: true,
    payouts_enabled: true,
    requirements: { currently_due: [], eventually_due: [] },
  };
  const status1 = calculateConnectAccountStatus(fullyVerifiedLive, false);
  check("1. Live account with all flags enabled is 'connected'", status1.connected === true && status1.onboardingStatus === "connected");

  // 2. Test account acct_1UT49LE7ARlmMd6l stuck on letterhead verification
  const testAccountPausedAtLetterhead = {
    id: "acct_1UT49LE7ARlmMd6l",
    livemode: false,
    details_submitted: true,
    charges_enabled: false,
    payouts_enabled: false,
    requirements: {
      currently_due: ["documents.company.letterhead"],
      eventually_due: ["business_profile.url"],
    },
  };
  const status2 = calculateConnectAccountStatus(testAccountPausedAtLetterhead, true);
  check(
    "2. Test account acct_1UT49LE7ARlmMd6l paused at letterhead is classified as 'connected' via test-mode bypass",
    status2.connected === true && status2.onboardingStatus === "connected" && status2.payoutsEnabled === true
  );

  // 3. Test account acct_1Uc3j1E7AR3Gig1F with details_submitted=false but letterhead requirement due
  const testAccountUc3j1 = {
    id: "acct_1Uc3j1E7AR3Gig1F",
    livemode: false,
    details_submitted: false,
    charges_enabled: false,
    payouts_enabled: false,
    requirements: {
      currently_due: ["documents.company.letterhead", "relationship.representative"],
      eventually_due: ["business_profile.url"],
    },
  };
  const status3 = calculateConnectAccountStatus(testAccountUc3j1, true);
  check(
    "3. Test account acct_1Uc3j1E7AR3Gig1F paused at manual verification evaluates as 'connected' in test mode",
    status3.connected === true && status3.onboardingStatus === "connected" && status3.payoutsEnabled === true
  );

  // 4. Live account with only eventually_due items (should NOT be action_required)
  const liveWithEventuallyDue = {
    id: "acct_live456",
    livemode: true,
    details_submitted: true,
    charges_enabled: false,
    payouts_enabled: false,
    requirements: {
      currently_due: [],
      eventually_due: ["tax_id"],
      pending_verification: ["identity_document"],
    },
  };
  const status4 = calculateConnectAccountStatus(liveWithEventuallyDue, false);
  check(
    "4. Live account with pending verification and eventually_due is 'pending', NOT 'action_required'",
    status4.onboardingStatus === "pending"
  );

  // 5. Server file inspection for webhooks and sync endpoints
  const serverContent = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

  check(
    "5a. Webhook listens for 'account.application.authorized'",
    serverContent.includes('"account.application.authorized"')
  );

  check(
    "5b. Webhook listens for 'account.application.deauthorized'",
    serverContent.includes('"account.application.deauthorized"')
  );

  check(
    "5c. Webhook listens for 'capability.updated'",
    serverContent.includes('"capability.updated"')
  );

  check(
    "5d. Raw body paths and webhook route include /api/stripe/webhook",
    serverContent.includes('"/api/stripe/webhook"')
  );

  check(
    "6. POST /api/stripe/connect/sync programmatic fallback endpoint is registered",
    serverContent.includes('app.post("/api/stripe/connect/sync"')
  );

  check(
    "7. executeAutomatedStripePayout allows test-mode connected accounts",
    serverContent.includes("isPayoutEligible") &&
    serverContent.includes("liveAccount.payouts_enabled || isTestMode")
  );

  // 8. Frontend creator page inspection
  const creatorPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/page.tsx"), "utf8");

  check(
    "8a. Frontend creator page has Sync Status button on action_required state",
    creatorPageContent.includes("Sync Status")
  );

  check(
    "8b. Frontend creator page handles clean return redirect via syncStripeStatus",
    creatorPageContent.includes("syncStripeStatus()") &&
    creatorPageContent.includes("window.history.replaceState")
  );

  console.log("\n==================================================================");
  console.log(`RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log("==================================================================");

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
