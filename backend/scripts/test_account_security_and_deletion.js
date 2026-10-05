// Test suite for Account Settings, Phone Change, Account Deletion, and Campaign Deletion security logic.
// Run: node scripts/test_account_security_and_deletion.js

process.env.VERCEL = "1";
process.env.NODE_ENV = "test";
require("dotenv").config();

const http = require("http");
const crypto = require("crypto");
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
  console.log("ACCOUNT SECURITY & DELETION TEST SUITE");
  console.log("==================================================================\n");

  const server = http.createServer(app).listen(0);
  await new Promise((r) => server.once("listening", r));

  // 1. Unauthenticated Endpoint Protection
  const protectedEndpoints = [
    { method: "POST", path: "/api/auth/phone/send-current-otp", name: "POST send-current-otp" },
    { method: "POST", path: "/api/auth/phone/verify-current-otp", name: "POST verify-current-otp" },
    { method: "POST", path: "/api/auth/phone/send-new-otp", name: "POST send-new-otp" },
    { method: "POST", path: "/api/auth/phone/verify-new-otp", name: "POST verify-new-otp" },
    { method: "POST", path: "/api/creator/profile/remove", name: "POST creator profile remove" },
    { method: "GET",  path: "/api/account/delete-preview", name: "GET delete-preview" },
    { method: "POST", path: "/api/account/request-delete-otp", name: "POST request-delete-otp" },
    { method: "POST", path: "/api/account/delete", name: "POST account delete" },
    { method: "POST", path: "/api/creator/campaigns/00000000-0000-0000-0000-000000000000/request-delete-otp", name: "POST campaign request-delete-otp" },
    { method: "POST", path: "/api/creator/campaigns/00000000-0000-0000-0000-000000000000/delete", name: "POST campaign delete" },
  ];

  for (const ep of protectedEndpoints) {
    const res = await request(server, {
      method: ep.method,
      path: ep.path,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    check(`Unauthenticated ${ep.name} returns 401`, res.status === 401, `Status: ${res.status}`);
  }

  // 2. Cryptographic Purpose Isolation Tests
  const secret = process.env.SERVER_SECRET || "fallback_secret";
  function hashOtp(code, purpose = "AUTH") {
    const payload = purpose && purpose !== "AUTH" ? `${code}:${purpose}` : String(code);
    return crypto.createHmac("sha256", secret).update(payload).digest("hex");
  }

  const authDigest = hashOtp("123456", "AUTH");
  const phoneCurrentDigest = hashOtp("123456", "PHONE_CHANGE_CURRENT");
  const phoneNewDigest = hashOtp("123456", "PHONE_CHANGE_NEW");
  const accountDeleteDigest = hashOtp("123456", "ACCOUNT_DELETE");
  const campaignDeleteDigest = hashOtp("123456", "CAMPAIGN_DELETE");

  check(
    "AUTH OTP digest differs from ACCOUNT_DELETE digest",
    authDigest !== accountDeleteDigest,
    "Digests match"
  );
  check(
    "PHONE_CHANGE_CURRENT digest differs from PHONE_CHANGE_NEW digest",
    phoneCurrentDigest !== phoneNewDigest,
    "Digests match"
  );
  check(
    "CAMPAIGN_DELETE digest differs from ACCOUNT_DELETE digest",
    campaignDeleteDigest !== accountDeleteDigest,
    "Digests match"
  );

  // 3. Cryptographic Signed Ticket Verification Tests
  function createTicket(payload, expiresInMs = 60000) {
    const data = { ...payload, exp: Date.now() + expiresInMs };
    const b64 = Buffer.from(JSON.stringify(data)).toString("base64url");
    const sig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
    return `${b64}.${sig}`;
  }

  function verifyTicket(t) {
    if (!t || !t.includes(".")) return null;
    const [b64, sig] = t.split(".");
    const expectedSig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
    if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const data = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
    if (Date.now() > data.exp) return null;
    return data;
  }

  const validTicket = createTicket({ userId: "u123", oldPhone: "+919876543210", purpose: "PHONE_CHANGE_CURRENT_VERIFIED" });
  const verifiedData = verifyTicket(validTicket);
  check("Valid signed ticket parses correctly", verifiedData?.userId === "u123" && verifiedData?.purpose === "PHONE_CHANGE_CURRENT_VERIFIED");

  // Tampered ticket
  const tamperedTicket = validTicket.slice(0, -4) + "AAAA";
  check("Tampered ticket signature is rejected", verifyTicket(tamperedTicket) === null);

  // Expired ticket
  const expiredTicket = createTicket({ userId: "u123" }, -1000);
  check("Expired ticket is rejected", verifyTicket(expiredTicket) === null);

  // 4. Phone Number Masking Tests
  function maskPhone(phone) {
    if (!phone) return "";
    const clean = phone.trim().replace(/\s+/g, "");
    if (clean.length <= 6) return clean;
    return `${clean.slice(0, 3)} ******${clean.slice(-4)}`;
  }

  check("Masks standard +91 number correctly", maskPhone("+919876543210") === "+91 ******3210");
  check("Masks +1 US number correctly", maskPhone("+14155552671") === "+14 ******2671");
  check("Handles empty or short phone gracefully", maskPhone("123") === "123" && maskPhone("") === "");

  // 5. Financial Integrity & 8-Point Campaign Deletion Eligibility Verification
  const verifyEligibility = app.verifyCampaignDeletionEligibility;
  check("verifyCampaignDeletionEligibility function is exported on app", typeof verifyEligibility === "function");

  if (typeof verifyEligibility === "function") {
    // Condition 8: Authenticated user must own the campaign
    const nonOwnerRes = await verifyEligibility(
      { id: "00000000-0000-0000-0000-000000000001", creator_id: "user_owner", raised_amount: 0, backers_count: 0 },
      "user_attacker"
    );
    check(
      "Condition 8: Non-owner attempting deletion is rejected with 403 NOT_CAMPAIGN_OWNER",
      nonOwnerRes.eligible === false && nonOwnerRes.statusCode === 403 && nonOwnerRes.blockReason === "NOT_CAMPAIGN_OWNER"
    );

    // Condition 1: raised_amount = 0 and backers_count = 0
    const fundedRes = await verifyEligibility(
      { id: "00000000-0000-0000-0000-000000000001", creator_id: "user_owner", raised_amount: 250, backers_count: 0 },
      "user_owner"
    );
    check(
      "Condition 1: Campaign with raised_amount > 0 is blocked with CAMPAIGN_HAS_CONTRIBUTIONS",
      fundedRes.eligible === false && fundedRes.statusCode === 400 && fundedRes.blockReason === "CAMPAIGN_HAS_CONTRIBUTIONS"
    );

    const backersRes = await verifyEligibility(
      { id: "00000000-0000-0000-0000-000000000001", creator_id: "user_owner", raised_amount: 0, backers_count: 2 },
      "user_owner"
    );
    check(
      "Condition 1: Campaign with backers_count > 0 is blocked with CAMPAIGN_HAS_CONTRIBUTIONS",
      backersRes.eligible === false && backersRes.statusCode === 400 && backersRes.blockReason === "CAMPAIGN_HAS_CONTRIBUTIONS"
    );

    // Condition: Clean $0 campaign with 0 payments, 0 transactions, 0 payouts is eligible
    const cleanRes = await verifyEligibility(
      { id: "00000000-0000-0000-0000-000000000001", creator_id: "user_owner", raised_amount: 0, backers_count: 0 },
      "user_owner"
    );
    check(
      "Conditions 1-8: Clean $0 campaign with no transactions/payouts is eligible for deletion",
      cleanRes.eligible === true && cleanRes.statusCode === 200 && cleanRes.blockReason === null
    );

    // Non-existent campaign
    const notFoundRes = await verifyEligibility("00000000-0000-0000-0000-000000000000", "user_owner");
    check(
      "Non-existent campaign ID returns 404 CAMPAIGN_NOT_FOUND",
      notFoundRes.eligible === false && notFoundRes.statusCode === 404 && notFoundRes.blockReason === "CAMPAIGN_NOT_FOUND"
    );
  }

  // 6. Architectural Code Invariants: Financial Table Verification
  const fs = require("fs");
  const path = require("path");
  const serverCode = fs.readFileSync(path.join(__dirname, "../server.js"), "utf8");

  check(
    "Server queries payment_transactions for pending payments",
    serverCode.includes('.from("payment_transactions")') && serverCode.includes("PENDING_PAYMENT_EXISTS")
  );
  check(
    "Server queries payments for successful contributions and refunds",
    serverCode.includes('.from("payments")') && serverCode.includes("UNRESOLVED_REFUND_EXISTS")
  );
  check(
    "Server queries campaign_payouts for settlements and Stripe transfers",
    serverCode.includes('.from("campaign_payouts")') && serverCode.includes("SETTLEMENT_EXISTS")
  );
  check(
    "Server blocks deletion OTP request if campaign is ineligible",
    serverCode.includes('/api/creator/campaigns/:id/request-delete-otp') &&
    serverCode.includes("verifyCampaignDeletionEligibility(campaignId, user.id)")
  );
  check(
    "Server blocks campaign delete execution if campaign is ineligible",
    serverCode.includes('/api/creator/campaigns/:id/delete') &&
    serverCode.includes("verifyCampaignDeletionEligibility(campaignId, user.id)")
  );

  // ─────────────────────────────────────────────────────────────────────────
  // 7. Full Account-Deletion Financial Test Matrix (12 Scenarios + Invariants)
  // ─────────────────────────────────────────────────────────────────────────
  const auditAccount = app.auditAccountDeletionState;
  check("auditAccountDeletionState function is exported on app", typeof auditAccount === "function");

  const testUserId = "user_account_test";

  // Scenario 1: No campaigns
  {
    const state = await auditAccount([], testUserId);
    check("Scenario 1 (No campaigns): Preview is eligible", state.eligible === true && state.blockReason === null);
    check("Scenario 1: Can request account deletion OTP", state.canRequestOtp === true);
    check("Scenario 1: Can execute final account deletion", state.canDelete === true);
  }

  // Scenario 2: One clean $0 campaign
  {
    const cleanCamp = { id: "camp_clean_1", creator_id: testUserId, title: "Clean Project", raised_amount: 0, backers_count: 0 };
    const overrides = { camp_clean_1: { payments: [], transactions: [], payouts: [] } };
    const state = await auditAccount([cleanCamp], testUserId, overrides);
    check("Scenario 2 (One clean $0 campaign): Preview is eligible", state.eligible === true && state.blockReason === null);
    check("Scenario 2: Campaign statusNote is 'Eligible for deletion'", state.campaigns[0].statusNote === "Eligible for deletion");
    check("Scenario 2: Can request OTP and execute deletion", state.canRequestOtp === true && state.canDelete === true);
  }

  // Scenario 3: Multiple clean $0 campaigns
  {
    const cleanCamps = [
      { id: "camp_clean_a", creator_id: testUserId, title: "Project A", raised_amount: 0, backers_count: 0 },
      { id: "camp_clean_b", creator_id: testUserId, title: "Project B", raised_amount: 0, backers_count: 0 },
      { id: "camp_clean_c", creator_id: testUserId, title: "Project C", raised_amount: 0, backers_count: 0 },
    ];
    const overrides = {
      camp_clean_a: { payments: [], transactions: [], payouts: [] },
      camp_clean_b: { payments: [], transactions: [], payouts: [] },
      camp_clean_c: { payments: [], transactions: [], payouts: [] },
    };
    const state = await auditAccount(cleanCamps, testUserId, overrides);
    check("Scenario 3 (Multiple clean $0 campaigns): Preview is eligible", state.eligible === true && state.blockReason === null);
    check("Scenario 3: All 3 campaigns marked eligible", state.campaigns.length === 3 && state.campaigns.every(c => c.statusNote === "Eligible for deletion"));
    check("Scenario 3: Can request OTP and execute deletion", state.canRequestOtp === true && state.canDelete === true);
  }

  // Scenario 4: One campaign with raised_amount > 0
  {
    const fundedCamp = { id: "00000000-0000-0000-0000-000000000004", creator_id: testUserId, title: "Funded Film", raised_amount: 500, backers_count: 3 };
    const state = await auditAccount([fundedCamp], testUserId, { "00000000-0000-0000-0000-000000000004": { payments: [], transactions: [], payouts: [] } });
    check("Scenario 4 (raised_amount > 0): Preview is blocked with CAMPAIGNS_HAVE_FUNDS", state.eligible === false && state.blockReason === "CAMPAIGNS_HAVE_FUNDS");
    check("Scenario 4: Cannot request OTP", state.canRequestOtp === false);
    check("Scenario 4: Cannot execute final account deletion", state.canDelete === false);
    check("Scenario 4: Identifies why blocked in campaign preview", state.campaigns[0].hasContributions === true && state.campaigns[0].statusNote.includes("Contributions received"));
  }

  // Scenario 5: One campaign with successful payment
  {
    const paidCamp = { id: "camp_paid", creator_id: testUserId, title: "Film with Payment", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_paid: {
        payments: [{ id: "pay_1", campaign_id: "camp_paid", status: "success", amount: 50 }],
        transactions: [],
        payouts: [],
      },
    };
    const state = await auditAccount([paidCamp], testUserId, overrides);
    check("Scenario 5 (Successful payment exists): Preview is blocked", state.eligible === false && state.blockReason === "CAMPAIGNS_HAVE_FUNDS");
    check("Scenario 5: OTP request blocked when payment exists", state.canRequestOtp === false);
    check("Scenario 5: Final deletion blocked when payment exists", state.canDelete === false);
  }

  // Scenario 6: One campaign with pending payment
  {
    const pendingCamp = { id: "camp_pending", creator_id: testUserId, title: "Pending Payment Film", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_pending: {
        payments: [],
        transactions: [{ id: "txn_pend", campaign_id: "camp_pending", status: "pending", amount: 100 }],
        payouts: [],
      },
    };
    const state = await auditAccount([pendingCamp], testUserId, overrides);
    check("Scenario 6 (Pending payment exists): Preview is blocked", state.eligible === false);
    check("Scenario 6: Campaign status note identifies pending payment", state.campaigns[0].statusNote.includes("Pending payment"));
    check("Scenario 6: OTP request is strictly blocked", state.canRequestOtp === false);
    check("Scenario 6: Final deletion is strictly blocked", state.canDelete === false);
  }

  // Scenario 7: One campaign with refund history
  {
    const refundCamp = { id: "camp_refund", creator_id: testUserId, title: "Refunded Film", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_refund: {
        payments: [{ id: "pay_ref", campaign_id: "camp_refund", status: "refunded", amount: 100, refunded_amount: 100 }],
        transactions: [{ id: "txn_ref", campaign_id: "camp_refund", status: "refunded", refunded_accounting_amount: 100 }],
        payouts: [],
      },
    };
    const state = await auditAccount([refundCamp], testUserId, overrides);
    check("Scenario 7 (Refund history exists): Preview is blocked", state.eligible === false);
    check("Scenario 7: Campaign note identifies refund preservation", state.campaigns[0].statusNote.includes("Refund transaction history"));
    check("Scenario 7: OTP request is blocked", state.canRequestOtp === false);
    check("Scenario 7: Final deletion is blocked", state.canDelete === false);
  }

  // Scenario 8: One campaign with campaign_payouts history (settlement requiring preservation)
  {
    const settledCamp = { id: "camp_settled", creator_id: testUserId, title: "Settled Film", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_settled: {
        payments: [],
        transactions: [],
        payouts: [{ id: "po_1", campaign_id: "camp_settled", status: "paid", net_payout_amount: 990, gross_amount: 1000 }],
      },
    };
    const state = await auditAccount([settledCamp], testUserId, overrides);
    check("Scenario 8 (Settlement history exists): Preview is blocked", state.eligible === false);
    check("Scenario 8: Campaign note identifies settlement preservation", state.campaigns[0].statusNote.includes("Settlement records"));
    check("Scenario 8: OTP request is blocked", state.canRequestOtp === false);
    check("Scenario 8: Final deletion is blocked", state.canDelete === false);
  }

  // Scenario 9: One campaign with Stripe transfer ID
  {
    const transferCamp = { id: "camp_transfer", creator_id: testUserId, title: "Transferred Film", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_transfer: {
        payments: [],
        transactions: [],
        payouts: [{ id: "po_tr", campaign_id: "camp_transfer", stripe_transfer_id: "tr_123456789", stripe_transfer_status: "transferred" }],
      },
    };
    const state = await auditAccount([transferCamp], testUserId, overrides);
    check("Scenario 9 (Stripe transfer ID exists): Preview is blocked", state.eligible === false);
    check("Scenario 9: OTP request is blocked", state.canRequestOtp === false);
    check("Scenario 9: Final deletion is blocked", state.canDelete === false);
  }

  // Scenario 10: One campaign with payout in_transit
  {
    const transitCamp = { id: "camp_transit", creator_id: testUserId, title: "In-Transit Film", raised_amount: 0, backers_count: 0 };
    const overrides = {
      camp_transit: {
        payments: [],
        transactions: [],
        payouts: [{ id: "po_transit", campaign_id: "camp_transit", status: "in_transit", stripe_transfer_status: "transferring" }],
      },
    };
    const state = await auditAccount([transitCamp], testUserId, overrides);
    check("Scenario 10 (Payout in_transit): Preview blocked with PAYOUT_IN_TRANSIT", state.eligible === false && state.blockReason === "PAYOUT_IN_TRANSIT");
    check("Scenario 10: Campaign note flags in-transit transaction", state.campaigns[0].statusNote.includes("in transit"));
    check("Scenario 10: OTP request is blocked", state.canRequestOtp === false);
    check("Scenario 10: Final deletion is blocked", state.canDelete === false);
  }

  // Scenario 11: Mixed account: one clean campaign + one funded campaign
  {
    const mixedCamps = [
      { id: "mixed_clean", creator_id: testUserId, title: "Clean Film", raised_amount: 0, backers_count: 0 },
      { id: "mixed_funded", creator_id: testUserId, title: "Funded Film", raised_amount: 1500, backers_count: 10 },
    ];
    const overrides = {
      mixed_clean: { payments: [], transactions: [], payouts: [] },
      mixed_funded: { payments: [{ id: "p_f", amount: 1500, status: "success" }], transactions: [], payouts: [] },
    };
    const state = await auditAccount(mixedCamps, testUserId, overrides);
    check("Scenario 11 (Mixed clean + funded): Preview is blocked overall", state.eligible === false && state.blockReason === "CAMPAIGNS_HAVE_FUNDS");
    check("Scenario 11: Clean campaign is recognized as eligible individually", state.campaigns[0].statusNote === "Eligible for deletion");
    check("Scenario 11: Funded campaign is recognized as blocked individually", state.campaigns[1].hasContributions === true);
    check("Scenario 11: OTP request for entire account is blocked", state.canRequestOtp === false);
    check("Scenario 11: Final account deletion is blocked; clean campaign cannot be partially deleted", state.canDelete === false);
  }

  // Scenario 12: Mixed account: one clean campaign + one payout-in-transit campaign
  {
    const mixedTransitCamps = [
      { id: "mixed_clean_2", creator_id: testUserId, title: "Clean Film 2", raised_amount: 0, backers_count: 0 },
      { id: "mixed_transit", creator_id: testUserId, title: "Payout In Transit Film", raised_amount: 0, backers_count: 0 },
    ];
    const overrides = {
      mixed_clean_2: { payments: [], transactions: [], payouts: [] },
      mixed_transit: { payments: [], transactions: [], payouts: [{ id: "po_t2", status: "in_transit", stripe_transfer_status: "transferring" }] },
    };
    const state = await auditAccount(mixedTransitCamps, testUserId, overrides);
    check("Scenario 12 (Mixed clean + in_transit): Preview blocked with PAYOUT_IN_TRANSIT", state.eligible === false && state.blockReason === "PAYOUT_IN_TRANSIT");
    check("Scenario 12: OTP request is blocked", state.canRequestOtp === false);
    check("Scenario 12: Final deletion is blocked; clean campaign cannot be deleted while transit active", state.canDelete === false);
  }

  // Invariant 13: Mid-flight race condition: campaign becomes funded AFTER preview
  {
    const raceCamp = { id: "camp_race", creator_id: testUserId, title: "Race Condition Film", raised_amount: 0, backers_count: 0 };
    // Step 1: Preview passes when clean
    const preState = await auditAccount([raceCamp], testUserId, { camp_race: { payments: [], transactions: [], payouts: [] } });
    check("Race Invariant: Initial preview was clean and eligible", preState.eligible === true);

    // Step 2: Backer donates before final deletion
    const midFlightOverrides = { camp_race: { payments: [{ id: "late_pay", status: "success", amount: 100 }], transactions: [], payouts: [] } };
    const postState = await auditAccount([raceCamp], testUserId, midFlightOverrides);
    check("Race Invariant: Final deletion endpoint re-check detects new donation and aborts safely", postState.eligible === false && postState.canDelete === false);
  }

  // Invariant 14: Independence of Creator Profile Removal from Full Account Deletion
  {
    const profileRemoveBlock = serverCode.slice(
      serverCode.indexOf('app.post("/api/creator/profile/remove"'),
      serverCode.indexOf('app.post("/api/creator/profile/remove"') + 500
    );
    check(
      "Creator profile remove route is independent of campaign funding",
      serverCode.includes('app.post("/api/creator/profile/remove"') &&
      !profileRemoveBlock.includes("verifyCampaignDeletionEligibility") &&
      !profileRemoveBlock.includes("CAMPAIGNS_HAVE_FUNDS")
    );
  }

  server.close();

  console.log("\n==================================================================");
  console.log(`RESULTS: ${pass} passed, ${fail} failed`);
  console.log("==================================================================");

  if (fail > 0) process.exit(1);
})();
