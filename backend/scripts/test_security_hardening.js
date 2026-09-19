// Regression tests for the hardening applied after the production incident audit.
//
// These cover the three findings that were exploitable without credentials:
//   1. Redirect URLs built from a caller-supplied origin (open redirect out of
//      Stripe-hosted Connect onboarding and Checkout).
//   2. The campaign-deadline sweep reachable with no authentication at all.
//   3. CORS trusting every *.vercel.app site while sending credentials.
//
// Run: node scripts/test_security_hardening.js

process.env.VERCEL = "1";            // suppress the in-process deadline interval
process.env.NODE_ENV = "test";
require("dotenv").config();

const http = require("http");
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
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, method, path, headers },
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
  console.log("SECURITY HARDENING REGRESSION SUITE");
  console.log("==================================================================\n");

  const server = http.createServer(app).listen(0);
  await new Promise((r) => server.once("listening", r));

  // ── 1. Deadline sweep requires authentication ───────────────────────────────
  for (const path of [
    "/api/creator/campaigns/check-deadlines",
    "/api/admin/check-campaign-deadlines",
  ]) {
    const res = await request(server, { method: "POST", path });
    check(
      `Unauthenticated POST ${path} is rejected`,
      res.status === 401 || res.status === 403,
      `expected 401/403, got ${res.status} ${res.body.slice(0, 120)}`
    );
  }

  // The cron alias locks down as soon as CRON_SECRET exists.
  {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret-value";

    const denied = await request(server, {
      method: "POST",
      path: "/api/cron/check-campaign-deadlines",
    });
    check(
      "Cron sweep without the secret is rejected when CRON_SECRET is set",
      denied.status === 401,
      `expected 401, got ${denied.status}`
    );

    const allowed = await request(server, {
      method: "POST",
      path: "/api/cron/check-campaign-deadlines",
      headers: { Authorization: "Bearer test-cron-secret-value" },
    });
    check(
      "Cron sweep with the correct bearer secret is accepted",
      allowed.status === 200,
      `expected 200, got ${allowed.status} ${allowed.body.slice(0, 120)}`
    );

    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }

  // ── 2. Stripe endpoints still require a real session ────────────────────────
  for (const [method, path] of [
    ["GET", "/api/stripe/connect/status"],
    ["POST", "/api/stripe/connect/onboard"],
  ]) {
    const res = await request(server, {
      method,
      path,
      headers: { "Content-Type": "application/json" },
      body: method === "POST" ? JSON.stringify({ origin: "https://evil.example" }) : undefined,
    });
    check(
      `Unauthenticated ${method} ${path} is rejected`,
      res.status === 401,
      `expected 401, got ${res.status}`
    );
    check(
      `${method} ${path} answers with JSON, never an HTML error page`,
      (res.headers["content-type"] || "").includes("application/json"),
      `content-type was ${res.headers["content-type"]}`
    );
  }

  // ── 3. CORS no longer trusts arbitrary vercel.app sites ─────────────────────
  const corsCases = [
    ["https://25-k-project.vercel.app", true],
    ["https://25-k-project-19gl.vercel.app", true],
    ["https://arishufilms.com", true],
    ["http://localhost:3000", true],
    ["https://evil.vercel.app", false],
    ["https://evil-25-k-project.vercel.app", false],
    ["https://attacker.example.com", false],
  ];
  for (const [origin, shouldAllow] of corsCases) {
    const res = await request(server, {
      method: "GET",
      path: "/api/health",
      headers: { Origin: origin },
    });
    const allowed = res.headers["access-control-allow-origin"] === origin;
    check(
      `CORS ${shouldAllow ? "allows" : "blocks"} ${origin}`,
      allowed === shouldAllow,
      `access-control-allow-origin was ${res.headers["access-control-allow-origin"] || "(absent)"}`
    );
  }

  server.close();

  console.log("\n==================================================================");
  console.log(`RESULTS: ${pass} passed, ${fail} failed`);
  console.log("==================================================================");
  process.exit(fail === 0 ? 0 : 1);
})().catch((err) => {
  console.error("Suite crashed:", err);
  process.exit(1);
});
