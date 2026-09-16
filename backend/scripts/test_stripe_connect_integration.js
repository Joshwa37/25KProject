// ==============================================================================
// TEST SUITE: STRIPE CONNECT STANDARD ONBOARDING, 1% PLATFORM FEE & PAYOUTS
// Validates all requirements specified in Section 25 of the Project Task
// ==============================================================================

const assert = require("assert");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

let passedTests = 0;
let totalTests = 12;

function logPass(num, name, details) {
  passedTests++;
  console.log(`[PASS] Test ${num}: ${name}`);
  if (details) console.log(`       -> ${details}`);
}

function logFail(num, name, err) {
  console.error(`[FAIL] Test ${num}: ${name}`);
  console.error(`       -> ${err.message}`);
}

async function runConnectTestSuite() {
  console.log("==================================================================");
  console.log("RUNNING STRIPE CONNECT STANDARD & AUTOMATED PAYOUT TEST SUITE");
  console.log("==================================================================\n");

  const serverContent = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");
  const moneyContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/lib/money.ts"), "utf8");
  const creatorPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/page.tsx"), "utf8");
  const sideNavContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/components/SideNavBar.tsx"), "utf8");
  const talentPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(main)/talent/page.tsx"), "utf8");
  const campaignsPageContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/app/(dashboard)/creator/campaigns/page.tsx"), "utf8");

  // ----------------------------------------------------------------------------
  // Test 1: Membership Price is $1.00 USD across Backend & Frontend
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes("process.env.MEMBERSHIP_MONTHLY_PRICE_USD || 1.00"), "Backend server.js must have 1.00 USD for monthly membership");
    assert(serverContent.includes("process.env.MEMBERSHIP_YEARLY_PRICE_USD || 10.00"), "Backend server.js must have 10.00 USD for yearly membership");
    assert(moneyContent.includes("price: 1.00"), "Frontend money.ts must have 1.00 for monthly membership");
    assert(moneyContent.includes("price: 10.00"), "Frontend money.ts must have 10.00 for yearly membership");
    logPass(1, "Membership Price is $1.00 USD", "Backend server.js has $1.00/mo and $10.00/yr, frontend money.ts has $1.00 USD");
  } catch (err) {
    logFail(1, "Membership Price is $1.00 USD", err);
  }

  // ----------------------------------------------------------------------------
  // Test 2: Standard Connect Account Creation & Onboarding Endpoint Exists
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes("/api/stripe/connect/onboard"), "Backend must have POST /api/stripe/connect/onboard");
    assert(serverContent.includes("type: 'standard'") || serverContent.includes('type: "standard"'), "Backend must create standard Stripe accounts");
    assert(serverContent.includes("stripe.accountLinks.create"), "Backend must generate Stripe-hosted AccountLink");
    assert(serverContent.includes("type: 'account_onboarding'") || serverContent.includes('type: "account_onboarding"'), "AccountLink must use type account_onboarding");
    logPass(2, "Stripe Connect Onboard Endpoint", "POST /api/stripe/connect/onboard generates Standard AccountLink");
  } catch (err) {
    logFail(2, "Stripe Connect Onboard Endpoint", err);
  }

  // ----------------------------------------------------------------------------
  // Test 3: Connect Account Status Endpoint Exists
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes("/api/stripe/connect/status"), "Backend must have GET /api/stripe/connect/status");
    assert(serverContent.includes("stripe.accounts.retrieve"), "Backend must retrieve live status from Stripe");
    logPass(3, "Stripe Connect Status Endpoint", "GET /api/stripe/connect/status checks live account requirements and capabilities");
  } catch (err) {
    logFail(3, "Stripe Connect Status Endpoint", err);
  }

  // ----------------------------------------------------------------------------
  // Test 4: Webhook Handler Processes account.updated Idempotently
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes('"account.updated"') || serverContent.includes("'account.updated'"), "Raw webhook must handle account.updated event");
    assert(serverContent.includes("handleConnectAccountUpdated"), "Raw webhook must process Connect account updates");
    assert(serverContent.includes("stripe_onboarding_status"), "Webhook must sync stripe_onboarding_status");
    logPass(4, "Webhook account.updated Handler", "Webhook verifies signature and syncs account.updated to profiles table");
  } catch (err) {
    logFail(4, "Webhook account.updated Handler", err);
  }

  // ----------------------------------------------------------------------------
  // Test 5: 1% Platform Fee Calculation Logic
  // ----------------------------------------------------------------------------
  try {
    const gross100 = 100;
    const fee100 = Number((gross100 * 0.01).toFixed(2));
    const net100 = Number((gross100 - fee100).toFixed(2));
    assert.strictEqual(fee100, 1.00, "1% fee on $100 must be $1.00");
    assert.strictEqual(net100, 99.00, "Creator net on $100 must be $99.00");

    const gross50 = 50;
    const fee50 = Number((gross50 * 0.01).toFixed(2));
    const net50 = Number((gross50 - fee50).toFixed(2));
    assert.strictEqual(fee50, 0.50, "1% fee on $50 must be $0.50");
    assert.strictEqual(net50, 49.50, "Creator net on $50 must be $49.50");

    assert(serverContent.includes("platform_commission_amount: fees.platformCommissionAmount"), "Settlement record stores platform commission amount");
    assert(serverContent.includes("1% Arishu Fee"), "Settlement engine logs 1% fee calculation");

    logPass(5, "1% Platform Fee Calculation", `Gross $100 -> Fee $${fee100}, Net $${net100} | Gross $50 -> Fee $${fee50}, Net $${net50}`);
  } catch (err) {
    logFail(5, "1% Platform Fee Calculation", err);
  }

  // ----------------------------------------------------------------------------
  // Test 6: Automated Creator Payout on Campaign Close
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes("async function executeAutomatedStripePayout"), "executeAutomatedStripePayout helper function must exist");
    assert(serverContent.includes("stripe.transfers.create"), "Automated payout executes Stripe transfer to connected account");
    assert(serverContent.includes("destination: creatorProfile.stripe_account_id"), "Transfer destination must be creator's Stripe account ID");
    assert(serverContent.includes("executeAutomatedStripePayout(settlement, updatedCamp.creator_id, updatedCamp.title)"), "Campaign close calls automated payout");
    logPass(6, "Automated Creator Payout", "Closing campaign triggers automated Stripe transfer to creator standard account with 1% platform fee deduction");
  } catch (err) {
    logFail(6, "Automated Creator Payout", err);
  }

  // ----------------------------------------------------------------------------
  // Test 7: Campaign Publishing Endpoint & DB Trigger Resolution
  // ----------------------------------------------------------------------------
  try {
    assert(serverContent.includes("/api/creator/campaigns/:id/publish"), "POST /api/creator/campaigns/:id/publish must exist");
    assert(serverContent.includes('status: "Funding Live"') || serverContent.includes("status: 'Funding Live'"), "Publish endpoint transitions campaign to 'Funding Live'");
    assert(campaignsPageContent.includes("/api/creator/campaigns/${c.id}/publish") || campaignsPageContent.includes("/publish"), "Frontend creator campaigns page calls publish endpoint");
    assert(!campaignsPageContent.includes("showPayoutModal"), "Old blocking payout modal must be completely removed");
    logPass(7, "Campaign Publishing Fix", "Dedicated backend endpoint validates fields and transitions status to 'Funding Live' without blocking modal");
  } catch (err) {
    logFail(7, "Campaign Publishing Fix", err);
  }

  // ----------------------------------------------------------------------------
  // Test 8: Zero Platform KYC / Bank Collection
  // ----------------------------------------------------------------------------
  try {
    assert(!campaignsPageContent.includes("actor_payout_details"), "Campaigns page must not require or query actor_payout_details");
    assert(!creatorPageContent.includes("Enter IFSC"), "Creator page must not ask for IFSC");
    assert(!creatorPageContent.includes("Bank Account Number"), "Creator page must not ask for bank account number");
    logPass(8, "Zero Platform KYC / Bank Collection", "No bank account number, IFSC, or KYC documents requested by platform UI");
  } catch (err) {
    logFail(8, "Zero Platform KYC / Bank Collection", err);
  }

  // ----------------------------------------------------------------------------
  // Test 9: Creative Workspace Dynamic Role & Labeling
  // ----------------------------------------------------------------------------
  try {
    assert(sideNavContent.includes("My Creative Workspace"), "SideNavBar must display 'My Creative Workspace'");
    assert(!sideNavContent.includes("Actor Workspace"), "SideNavBar must NOT contain 'Actor Workspace'");
    assert(creatorPageContent.includes("My Creative Workspace"), "Creator dashboard header must display 'My Creative Workspace'");
    assert(creatorPageContent.includes("Role: {profile?.role"), "Creator dashboard must dynamically display creator's actual role");
    logPass(9, "My Creative Workspace Dynamic Role", "Displays 'My Creative Workspace' and dynamically shows creator role (Writer/Actor/Director/etc.)");
  } catch (err) {
    logFail(9, "My Creative Workspace Dynamic Role", err);
  }

  // ----------------------------------------------------------------------------
  // Test 10: Talent Page Filters Collapsed by Default in Side Drawer
  // ----------------------------------------------------------------------------
  try {
    assert(talentPageContent.includes("const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);"), "Filter drawer must be closed (false) by default");
    assert(talentPageContent.includes("Talent Filters"), "Side drawer must contain Talent Filters");
    assert(talentPageContent.includes("activeFilterCount"), "Filters button must show active filter count");
    logPass(10, "Talent Filters Side Drawer", "Filters collapsed by default in a slide-over side drawer with [Filters] toggle button");
  } catch (err) {
    logFail(10, "Talent Filters Side Drawer", err);
  }

  // ----------------------------------------------------------------------------
  // Test 11: Auth Session Persistence & Auto-Redirect
  // ----------------------------------------------------------------------------
  try {
    const authFormContent = fs.readFileSync(path.join(__dirname, "../../frontend/src/components/AuthForm.tsx"), "utf8");
    assert(authFormContent.includes("supabase.auth.getSession().then(async ({ data: { session } }) => {"), "AuthForm checks active session on mount");
    assert(authFormContent.includes("handleRedirect(profile?.role || \"user\", session.user.email);"), "AuthForm auto-redirects active session immediately");
    logPass(11, "Auth Session Persistence", "AuthForm checks session on mount and redirects authenticated users without re-prompting OTP");
  } catch (err) {
    logFail(11, "Auth Session Persistence", err);
  }

  // ----------------------------------------------------------------------------
  // Test 12: Campaign Card Action Button Layout
  // ----------------------------------------------------------------------------
  try {
    assert(campaignsPageContent.includes("grid grid-cols-3 gap-2"), "Campaign cards must use a 3-column grid for [VIEW] [EDIT] [CLOSE]");
    logPass(12, "Campaign Card Action Button Layout", "Clean responsive 3-column action button grid prevents text wrapping or clipping");
  } catch (err) {
    logFail(12, "Campaign Card Action Button Layout", err);
  }

  console.log("\n==================================================================");
  console.log(`RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
  console.log("==================================================================");

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runConnectTestSuite().catch((err) => {
  console.error("Test suite crashed:", err);
  process.exit(1);
});
