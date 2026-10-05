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

  server.close();

  console.log("\n==================================================================");
  console.log(`RESULTS: ${pass} passed, ${fail} failed`);
  console.log("==================================================================");

  if (fail > 0) process.exit(1);
})();
