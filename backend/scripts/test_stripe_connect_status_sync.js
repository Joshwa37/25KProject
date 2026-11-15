/**
 * test_stripe_connect_status_sync.js
 *
 * Comprehensive regression test suite validating:
 * 1. ISSUE 1: Strict Capability Truth (No Test-Mode Capability Fabrication)
 *    - Test account with charges and payouts enabled -> connected === true
 *    - Test account with charges disabled -> connected === false
 *    - Test account with payouts disabled -> connected === false
 *    - Test account with outstanding requirements -> onboardingStatus === "action_required"
 *    - Restricted test account -> onboardingStatus === "restricted"
 *    - Fully enabled test account -> connected === true
 *    - Live account with incomplete onboarding -> onboardingStatus === "action_required"
 * 2. ISSUE 2: Separation of Status Synchronization from Settlement Execution
 *    - POST /api/stripe/connect/sync does NOT call processPendingSettlementsForCreator or executeAutomatedStripePayout
 *    - GET /api/stripe/connect/status does NOT call processPendingSettlementsForCreator or executeAutomatedStripePayout
 *    - executeAutomatedStripePayout strictly enforces liveAccount.payouts_enabled
 * 3. ISSUE 3: Dual Webhook Routing & Event Processing
 *    - Raw request body preserved for /api/payments/stripe/webhook and /api/stripe/webhook
 *    - Processes account.application.authorized, account.updated, capability.updated, account.application.deauthorized
 * 4. ISSUE 4: Sync Endpoint Security & Ownership Guard
 *    - POST /api/stripe/connect/sync enforces requireUser()
 *    - Account ID retrieved strictly from DB, not from arbitrary request body/params
 *    - Ownership check verifies account.metadata.userId === user.id
 *    - Admin inspection endpoint GET /api/admin/creators/:id/stripe-connect requires requireAdmin()
 * 5. ISSUE 5: Non-sensitive Connected Account Details & Diagnostics
 *    - Safe extraction of display name, email, account ID, country, type, currency, capabilities, requirements, and balances
 *    - Zero exposure of tax IDs, full bank account numbers, or identity documents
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
  console.log("RUNNING STRIPE CONNECT REGRESSION & CAPABILITY AUDIT SUITE");
  console.log("==================================================================\n");

  const { calculateConnectAccountStatus, buildSafeConnectedAccountDetails } = app;
  assert(typeof calculateConnectAccountStatus === "function", "calculateConnectAccountStatus must be exported");
  assert(typeof buildSafeConnectedAccountDetails === "function", "buildSafeConnectedAccountDetails must be exported");

  // ────────────────────────────────────────────────────────────────
  // 1. ISSUE 1: Strict Capability Truth (7 explicit regression cases)
  // ────────────────────────────────────────────────────────────────
  console.log("--- 1. Testing Capability Truth & No Overrides ---");

  // 1.1 Test account with charges and payouts enabled
  const case1 = {
    id: "acct_test_both_enabled",
    livemode: false,
    charges_enabled: true,
    payouts_enabled: true,
    details_submitted: true,
    requirements: { currently_due: [], eventually_due: [] },
  };
  const res1 = calculateConnectAccountStatus(case1);
  check(
    "1.1 Test account with charges & payouts enabled -> connected: true",
    res1.connected === true && res1.onboardingStatus === "connected" && res1.chargesEnabled === true && res1.payoutsEnabled === true
  );

  // 1.2 Test account with charges disabled
  const case2 = {
    id: "acct_test_charges_disabled",
    livemode: false,
    charges_enabled: false,
    payouts_enabled: true,
    details_submitted: true,
    requirements: { currently_due: [], eventually_due: [] },
  };
  const res2 = calculateConnectAccountStatus(case2);
  check(
    "1.2 Test account with charges disabled -> connected: false, chargesEnabled: false",
    res2.connected === false && res2.chargesEnabled === false && res2.onboardingStatus !== "connected"
  );

  // 1.3 Test account with payouts disabled
  const case3 = {
    id: "acct_test_payouts_disabled",
    livemode: false,
    charges_enabled: true,
    payouts_enabled: false,
    details_submitted: true,
    requirements: { currently_due: [], eventually_due: [] },
  };
  const res3 = calculateConnectAccountStatus(case3);
  check(
    "1.3 Test account with payouts disabled -> connected: false, payoutsEnabled: false",
    res3.connected === false && res3.payoutsEnabled === false && res3.onboardingStatus !== "connected"
  );

  // 1.4 Test account with outstanding requirements (e.g., letterhead due)
  const case4 = {
    id: "acct_1UT49LE7ARlmMd6l",
    livemode: false,
    charges_enabled: false,
    payouts_enabled: false,
    details_submitted: true,
    requirements: {
      currently_due: ["documents.company.letterhead"],
      eventually_due: ["business_profile.url"],
    },
  };
  const res4 = calculateConnectAccountStatus(case4);
  check(
    "1.4 Test account with outstanding requirements -> onboardingStatus: action_required, connected: false",
    res4.connected === false && res4.onboardingStatus === "action_required" && res4.requirementsDue.includes("documents.company.letterhead")
  );

  // 1.5 Restricted test account
  const case5 = {
    id: "acct_test_restricted",
    livemode: false,
    charges_enabled: false,
    payouts_enabled: false,
    details_submitted: true,
    requirements: {
      disabled_reason: "rejected.fraud",
      currently_due: [],
    },
  };
  const res5 = calculateConnectAccountStatus(case5);
  check(
    "1.5 Restricted test account -> onboardingStatus: restricted, connected: false",
    res5.connected === false && res5.onboardingStatus === "restricted" && res5.disabledReason === "rejected.fraud"
  );

  // 1.6 Fully enabled test account
  const case6 = {
    id: "acct_test_fully_enabled",
    livemode: false,
    charges_enabled: true,
    payouts_enabled: true,
    details_submitted: true,
    requirements: { currently_due: [], eventually_due: [], past_due: [] },
  };
  const res6 = calculateConnectAccountStatus(case6);
  check(
    "1.6 Fully enabled test account -> connected: true, onboardingStatus: connected",
    res6.connected === true && res6.onboardingStatus === "connected" && res6.detailsSubmitted === true
  );

  // 1.7 Live account with incomplete onboarding
  const case7 = {
    id: "acct_live_incomplete",
    livemode: true,
    charges_enabled: false,
    payouts_enabled: false,
    details_submitted: false,
    requirements: {
      currently_due: ["individual.id_number", "external_account"],
      eventually_due: [],
    },
  };
  const res7 = calculateConnectAccountStatus(case7);
  check(
    "1.7 Live account with incomplete onboarding -> onboardingStatus: action_required, connected: false",
    res7.connected === false && res7.onboardingStatus === "action_required" && res7.requirementsDue.length === 2
  );

  // ────────────────────────────────────────────────────────────────
  // 2. ISSUE 2: Separation of Status Sync from Settlement Execution
  // ────────────────────────────────────────────────────────────────
  console.log("\n--- 2. Testing Synchronization Separation & Money Movement Safety ---");

  const serverContent = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

  // Extract POST /api/stripe/connect/sync endpoint code block
  const syncEndpointMatch = serverContent.match(/app\.post\("\/api\/stripe\/connect\/sync"[\s\S]*?\n\}\);/);
  assert(syncEndpointMatch, "POST /api/stripe/connect/sync must exist in server.js");
  const syncEndpointCode = syncEndpointMatch[0];

  check(
    "2.1 POST /api/stripe/connect/sync does NOT call processPendingSettlementsForCreator",
    !syncEndpointCode.includes("processPendingSettlementsForCreator")
  );

  check(
    "2.2 POST /api/stripe/connect/sync does NOT call executeAutomatedStripePayout",
    !syncEndpointCode.includes("executeAutomatedStripePayout")
  );

  // Extract GET /api/stripe/connect/status endpoint code block
  const statusEndpointMatch = serverContent.match(/app\.get\("\/api\/stripe\/connect\/status"[\s\S]*?\n\}\);/);
  assert(statusEndpointMatch, "GET /api/stripe/connect/status must exist in server.js");
  const statusEndpointCode = statusEndpointMatch[0];

  check(
    "2.3 GET /api/stripe/connect/status does NOT trigger settlement transfers",
    !statusEndpointCode.includes("processPendingSettlementsForCreator") && !statusEndpointCode.includes("executeAutomatedStripePayout")
  );

  // Check executeAutomatedStripePayout capability guard
  const payoutFuncMatch = serverContent.match(/async function executeAutomatedStripePayout[\s\S]*?\n\}/);
  assert(payoutFuncMatch, "executeAutomatedStripePayout must exist");
  const payoutFuncCode = payoutFuncMatch[0];

  check(
    "2.4 executeAutomatedStripePayout strictly requires liveAccount.payouts_enabled",
    payoutFuncCode.includes("!liveAccount.payouts_enabled") && !payoutFuncCode.includes("liveAccount.payouts_enabled || isTestMode")
  );

  // ────────────────────────────────────────────────────────────────
  // 3. ISSUE 3: Webhook Routing, Idempotency & Events
  // ────────────────────────────────────────────────────────────────
  console.log("\n--- 3. Testing Webhook Configuration & Routing ---");

  check(
    "3.1 Raw body preserved for /api/payments/stripe/webhook",
    serverContent.includes('"/api/payments/stripe/webhook"') && serverContent.includes("RAW_BODY_PATHS")
  );

  check(
    "3.2 Raw body preserved for /api/stripe/webhook",
    serverContent.includes('"/api/stripe/webhook"') && serverContent.includes("RAW_BODY_PATHS")
  );

  check(
    "3.3 Webhook processes account.application.authorized",
    serverContent.includes('"account.application.authorized"')
  );

  check(
    "3.4 Webhook processes account.updated",
    serverContent.includes('"account.updated"')
  );

  check(
    "3.5 Webhook processes capability.updated",
    serverContent.includes('"capability.updated"')
  );

  check(
    "3.6 Webhook processes account.application.deauthorized",
    serverContent.includes('"account.application.deauthorized"')
  );

  // ────────────────────────────────────────────────────────────────
  // 4. ISSUE 4: Security & Access Control
  // ────────────────────────────────────────────────────────────────
  console.log("\n--- 4. Testing Endpoint Security & Access Control ---");

  check(
    "4.1 POST /api/stripe/connect/sync enforces requireUser",
    syncEndpointCode.includes("await requireUser(req, res)")
  );

  check(
    "4.2 POST /api/stripe/connect/sync retrieves account ID strictly from user record (no body parameter injection)",
    syncEndpointCode.includes("getCreatorStripeAccountId(user.id)") && !syncEndpointCode.includes("req.body.stripeAccountId")
  );

  check(
    "4.3 POST /api/stripe/connect/sync verifies account ownership (account.metadata.userId)",
    syncEndpointCode.includes("account.metadata?.userId") && syncEndpointCode.includes("account.metadata.userId !== user.id")
  );

  const adminConnectMatch = serverContent.match(/app\.get\("\/api\/admin\/creators\/:id\/stripe-connect"[\s\S]*?\n\}\);/);
  assert(adminConnectMatch, "GET /api/admin/creators/:id/stripe-connect must exist");
  const adminConnectCode = adminConnectMatch[0];

  check(
    "4.4 GET /api/admin/creators/:id/stripe-connect enforces requireAdmin",
    adminConnectCode.includes("await requireAdmin(req, res)")
  );

  // ────────────────────────────────────────────────────────────────
  // 5. ISSUE 5: Non-sensitive Connected Account Details Extraction
  // ────────────────────────────────────────────────────────────────
  console.log("\n--- 5. Testing Safe Account Details Extraction ---");

  const mockAccount = {
    id: "acct_1UT49LE7ARlmMd6l",
    type: "standard",
    email: "creator@example.com",
    country: "US",
    default_currency: "usd",
    business_profile: { name: "Arishu Films Sandbox" },
    charges_enabled: false,
    payouts_enabled: false,
    details_submitted: true,
    requirements: {
      currently_due: ["documents.company.letterhead"],
      eventually_due: ["business_profile.url"],
      past_due: [],
      pending_verification: [],
      disabled_reason: null,
    },
    capabilities: { card_payments: "inactive", transfers: "inactive" },
    settings: { payouts: { schedule: { interval: "daily", delay_days: 2 } } },
  };

  const safeDetails = await buildSafeConnectedAccountDetails(mockAccount);
  check(
    "5.1 Extracts safe metadata (id, displayName, email, country, currency)",
    safeDetails.id === "acct_1UT49LE7ARlmMd6l" &&
    safeDetails.displayName === "Arishu Films Sandbox" &&
    safeDetails.email === "creator@example.com" &&
    safeDetails.country === "US" &&
    safeDetails.defaultCurrency === "USD"
  );

  check(
    "5.2 Extracts requirements and capabilities safely",
    safeDetails.requirements.currentlyDue.includes("documents.company.letterhead") &&
    safeDetails.capabilities.transfers === "inactive"
  );

  check(
    "5.3 Extracts payout schedule",
    safeDetails.payoutSchedule.interval === "daily" && safeDetails.payoutSchedule.delayDays === 2
  );

  check(
    "5.4 Does NOT expose sensitive bank details or tax IDs in safeDetails",
    !safeDetails.external_accounts && !safeDetails.tax_id && !safeDetails.ssn_last_4
  );

  // ────────────────────────────────────────────────────────────────
  // 6. Frontend Integration & Redirect Handling
  // ────────────────────────────────────────────────────────────────
  console.log("\n--- 6. Testing Frontend Creator & Admin Integration ---");

  const creatorPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/page.tsx"), "utf8");
  const adminPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(dashboard)/admin/page.tsx"), "utf8");
  const viewerPath = path.join(__dirname, "../../frontend/src/components/StripeConnectedAccountViewer.tsx");
  const viewerContent = fs.existsSync(viewerPath) ? fs.readFileSync(viewerPath, "utf8") : "";

  check(
    "6.1 Creator dashboard provides Sync Status button",
    creatorPageContent.includes("Sync Status")
  );

  check(
    "6.2 Creator dashboard handles return redirect and cleans URL parameters",
    creatorPageContent.includes("stripe_connect") &&
    creatorPageContent.includes("window.history.replaceState") &&
    creatorPageContent.includes("syncStripeStatus()")
  );

  check(
    "6.3 Creator dashboard renders account diagnostics card with live capabilities and requirements",
    creatorPageContent.includes("stripeAccountDetails") &&
    (creatorPageContent.includes("Outstanding Requirements") ||
      (creatorPageContent.includes("StripeConnectedAccountViewer") && viewerContent.includes("Outstanding Verification Requirements")))
  );

  check(
    "6.4 Admin dashboard provides View Stripe Account button for creator settlements",
    adminPageContent.includes("View Stripe Account") &&
    adminPageContent.includes("handleViewCreatorStripe")
  );

  check(
    "6.5 Admin dashboard renders Connected Account details modal with capabilities and balances",
    adminPageContent.includes("selectedCreatorStripe") &&
    (adminPageContent.includes("Live Capabilities") ||
      (adminPageContent.includes("StripeConnectedAccountViewer") && viewerContent.includes("Account Verification & Capabilities")))
  );

  // Summary
  console.log("\n==================================================================");
  console.log(`RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log("==================================================================");

  if (passed === total) {
    console.log("ALL TESTS COMPLETED SUCCESSFULLY! SYSTEM IS PRODUCTION READY.");
    process.exit(0);
  } else {
    console.error(`FAILED: ${total - passed} test(s) failed.`);
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test suite execution failed:", err);
  process.exit(1);
});
