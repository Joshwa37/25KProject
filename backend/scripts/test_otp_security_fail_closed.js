/**
 * Regression Suite: OTP Security Fail-Closed & Plaintext Prevention
 *
 * Verifies:
 * 1. Plaintext OTP storage permitted ONLY when NODE_ENV === "development" AND VERCEL is unset.
 * 2. Missing SERVER_SECRET in production, Vercel, staging, test, and unidentified (missing NODE_ENV) fails closed (SERVER_SECRET_MISSING).
 * 3. Missing code_hash column in non-dev environments fails closed (OTP_HASH_COLUMN_MISSING).
 * 4. Valid SERVER_SECRET in production/staging/test/unidentified stores HMAC digest, NEVER plaintext.
 * 5. Isolated local development allows plaintext fallback when SERVER_SECRET is missing.
 * 6. Isolated local development with valid SERVER_SECRET but missing code_hash column retries and safely falls back to plaintext without throwing.
 * 7. otpCodeMatches() rejects legacy plaintext verification in production, staging, test, Vercel, and missing NODE_ENV.
 * 8. otpCodeMatches() permits plaintext verification strictly in development (VERCEL unset).
 * 9. otpCodeMatches() preserves valid HMAC verification across all environments and rejects tampered codes/purposes.
 * 10. OTP values are NEVER written to application logs in normal Twilio mode (masked phone only).
 * 11. OTP values are NEVER written to application logs in mock mode (masked phone only).
 */

const assert = require("assert");
const http = require("http");

process.env.SUPABASE_URL = process.env.SUPABASE_URL || "https://placeholder-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "mock-service-role-key-for-unit-tests";
process.env.NODE_ENV = "test";

const app = require("../server.js");

async function runOtpSecurityTests() {
  console.log("==================================================================");
  console.log("REGRESSION SUITE: OTP SECURITY FAIL-CLOSED & PLAINTEXT PREVENTION");
  console.log("==================================================================\n");

  const originalEnv = { ...process.env };
  const mockInsertedRows = [];

  // Mock supabaseAdmin
  const mockDb = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: { id: "mock-user-12345" }, error: null }),
            }),
          }),
        };
      }
      if (table === "whatsapp_otps") {
        return {
          update: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
          delete: () => ({ eq: () => ({ lt: () => Promise.resolve({ error: null }) }) }),
          insert: async (row) => {
            if (mockDb.simulateMissingColumn && "code_hash" in row) {
              return { error: { code: "42703", message: 'column "code_hash" of relation "whatsapp_otps" does not exist' } };
            }
            mockInsertedRows.push({ ...row });
            return { error: null };
          },
          select: () => {
            const chain = {
              eq: () => chain,
              gt: () => chain,
              gte: () => chain,
              lt: () => chain,
              order: () => chain,
              then: (resolve) => resolve({ data: [], error: null }),
            };
            return chain;
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
    simulateMissingColumn: false,
  };

  if (app.setSupabaseAdmin) {
    app.setSupabaseAdmin(mockDb);
  }

  try {
    const nonDevEnvs = [
      { name: "Production", env: { NODE_ENV: "production" } },
      { name: "Vercel Preview (dev NODE_ENV + VERCEL=1)", env: { NODE_ENV: "development", VERCEL: "1" } },
      { name: "Staging", env: { NODE_ENV: "staging" } },
      { name: "Test", env: { NODE_ENV: "test" } },
      { name: "Unidentified (missing NODE_ENV)", env: { NODE_ENV: undefined, VERCEL: undefined } },
    ];

    let testCounter = 1;

    // ─────────────────────────────────────────────────────────────────
    // Group 1: Missing SERVER_SECRET in all non-dev environments
    // ─────────────────────────────────────────────────────────────────
    for (const target of nonDevEnvs) {
      console.log(`--- ${testCounter}. Missing SERVER_SECRET in ${target.name} ---`);
      if (target.env.NODE_ENV !== undefined) {
        process.env.NODE_ENV = target.env.NODE_ENV;
      } else {
        delete process.env.NODE_ENV;
      }
      if (target.env.VERCEL !== undefined) {
        process.env.VERCEL = target.env.VERCEL;
      } else {
        delete process.env.VERCEL;
      }
      delete process.env.SERVER_SECRET;
      mockInsertedRows.length = 0;

      let threw = false;
      try {
        await app.insertSecureOtpRecord({
          phone: "+1415555000" + testCounter,
          code: "123456",
          purpose: "AUTH",
          expiresAt: new Date(Date.now() + 300000).toISOString(),
        });
      } catch (err) {
        threw = true;
        assert.strictEqual(err.code, "SERVER_SECRET_MISSING");
        assert.ok(err.message.includes("SERVER_SECRET is required"));
      }
      assert.strictEqual(threw, true, `Must fail closed when SERVER_SECRET is missing in ${target.name}`);
      assert.strictEqual(mockInsertedRows.length, 0, `No row inserted in ${target.name} when secret missing`);
      console.log(`[PASS] ${testCounter}. Missing SERVER_SECRET in ${target.name} fails closed.\n`);
      testCounter++;
    }

    // ─────────────────────────────────────────────────────────────────
    // Group 2: Missing code_hash column in non-dev environments
    // ─────────────────────────────────────────────────────────────────
    for (const target of nonDevEnvs) {
      console.log(`--- ${testCounter}. Missing code_hash column in ${target.name} ---`);
      if (target.env.NODE_ENV !== undefined) {
        process.env.NODE_ENV = target.env.NODE_ENV;
      } else {
        delete process.env.NODE_ENV;
      }
      if (target.env.VERCEL !== undefined) {
        process.env.VERCEL = target.env.VERCEL;
      } else {
        delete process.env.VERCEL;
      }
      process.env.SERVER_SECRET = "secure_test_hmac_secret_key_1234567890";
      mockDb.simulateMissingColumn = true;
      mockInsertedRows.length = 0;

      let threw = false;
      try {
        await app.insertSecureOtpRecord({
          phone: "+1415555100" + testCounter,
          code: "654321",
          purpose: "AUTH",
          expiresAt: new Date(Date.now() + 300000).toISOString(),
        });
      } catch (err) {
        threw = true;
        assert.strictEqual(err.code, "OTP_HASH_COLUMN_MISSING");
        assert.ok(err.message.includes("whatsapp_otps.code_hash column is missing"));
      }
      assert.strictEqual(threw, true, `Must fail closed when code_hash column missing in ${target.name}`);
      console.log(`[PASS] ${testCounter}. Missing code_hash column in ${target.name} fails closed.\n`);
      testCounter++;
    }

    // ─────────────────────────────────────────────────────────────────
    // Group 3: Valid secret stores HMAC digest, never plaintext
    // ─────────────────────────────────────────────────────────────────
    for (const target of nonDevEnvs) {
      console.log(`--- ${testCounter}. Proper HMAC Storage in ${target.name} ---`);
      if (target.env.NODE_ENV !== undefined) {
        process.env.NODE_ENV = target.env.NODE_ENV;
      } else {
        delete process.env.NODE_ENV;
      }
      if (target.env.VERCEL !== undefined) {
        process.env.VERCEL = target.env.VERCEL;
      } else {
        delete process.env.VERCEL;
      }
      process.env.SERVER_SECRET = "secure_test_hmac_secret_key_1234567890";
      mockDb.simulateMissingColumn = false;
      mockInsertedRows.length = 0;

      await app.insertSecureOtpRecord({
        phone: "+1415555200" + testCounter,
        code: "987654",
        purpose: "AUTH",
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      });

      assert.strictEqual(mockInsertedRows.length, 1);
      const row = mockInsertedRows[0];
      assert.ok(row.code_hash && typeof row.code_hash === "string" && row.code_hash.length === 64);
      assert.strictEqual(row.code, undefined, `Plaintext code must NEVER be stored in ${target.name}`);
      console.log(`[PASS] ${testCounter}. Valid ${target.name} stores keyed HMAC digest with zero plaintext.\n`);
      testCounter++;
    }

    // ─────────────────────────────────────────────────────────────────
    // Group 4: Isolated local development fallback (missing secret)
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Isolated Local Development Fallback (Missing Secret) ---`);
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    delete process.env.SERVER_SECRET;
    mockDb.simulateMissingColumn = false;
    mockInsertedRows.length = 0;

    await app.insertSecureOtpRecord({
      phone: "+14155553001",
      code: "112233",
      purpose: "AUTH",
      expiresAt: new Date(Date.now() + 300000).toISOString(),
    });

    assert.strictEqual(mockInsertedRows.length, 1);
    const devRow = mockInsertedRows[0];
    assert.strictEqual(devRow.code, "112233", "Dev mode allows local plaintext when secret missing");
    assert.strictEqual(devRow.code_hash, undefined);
    console.log(`[PASS] ${testCounter}. Isolated local development missing-secret fallback verified.\n`);
    testCounter++;

    // ─────────────────────────────────────────────────────────────────
    // Group 4b: Local development with valid SERVER_SECRET but missing code_hash column
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Local Development with Valid Secret but Missing code_hash Column ---`);
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    process.env.SERVER_SECRET = "valid_local_dev_secret_key_999";
    mockDb.simulateMissingColumn = true;
    mockInsertedRows.length = 0;

    await app.insertSecureOtpRecord({
      phone: "+14155553002",
      code: "334455",
      purpose: "AUTH",
      expiresAt: new Date(Date.now() + 300000).toISOString(),
    });

    assert.strictEqual(mockInsertedRows.length, 1, "Must retry and insert exactly one plaintext record in dev");
    const devSchemaFallbackRow = mockInsertedRows[0];
    assert.strictEqual(devSchemaFallbackRow.code, "334455", "Must store plaintext code on schema column retry in dev");
    assert.strictEqual(devSchemaFallbackRow.code_hash, undefined, "code_hash must be undefined on fallback");
    console.log(`[PASS] ${testCounter}. Local development gracefully retried and fell back to plaintext on missing code_hash column.\n`);
    testCounter++;

    // ─────────────────────────────────────────────────────────────────
    // Group 5: Legacy plaintext verification rejection in non-dev
    // ─────────────────────────────────────────────────────────────────
    for (const target of nonDevEnvs) {
      console.log(`--- ${testCounter}. Reject Legacy Plaintext Verification in ${target.name} ---`);
      if (target.env.NODE_ENV !== undefined) {
        process.env.NODE_ENV = target.env.NODE_ENV;
      } else {
        delete process.env.NODE_ENV;
      }
      if (target.env.VERCEL !== undefined) {
        process.env.VERCEL = target.env.VERCEL;
      } else {
        delete process.env.VERCEL;
      }

      // Legacy row with plaintext code
      const legacyRow = { code: "654321" };
      const matched = app.otpCodeMatches("654321", legacyRow, "AUTH");
      assert.strictEqual(matched, false, `Plaintext OTP verification must be REJECTED in ${target.name}`);
      console.log(`[PASS] ${testCounter}. Plaintext OTP verification rejected in ${target.name}.\n`);
      testCounter++;
    }

    // ─────────────────────────────────────────────────────────────────
    // Group 6: Legacy plaintext verification allowed strictly in local dev
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Allow Legacy Plaintext Verification strictly in Development ---`);
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    const devLegacyRow = { code: "654321" };
    assert.strictEqual(app.otpCodeMatches("654321", devLegacyRow, "AUTH"), true, "Valid dev code matches");
    assert.strictEqual(app.otpCodeMatches("000000", devLegacyRow, "AUTH"), false, "Wrong dev code rejected");
    console.log(`[PASS] ${testCounter}. Local dev allows plaintext verification for legacy dev testing.\n`);
    testCounter++;

    // ─────────────────────────────────────────────────────────────────
    // Group 7: Valid HMAC verification preserved across environments
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Valid HMAC Verification Preserved & Purpose Bound ---`);
    process.env.NODE_ENV = "production";
    delete process.env.VERCEL;
    process.env.SERVER_SECRET = "secure_test_hmac_secret_key_1234567890";

    const authHash = app.hashOtpCode("554433", "AUTH");
    const hmacRow = { code_hash: authHash };

    assert.strictEqual(app.otpCodeMatches("554433", hmacRow, "AUTH"), true, "Correct code and purpose matches");
    assert.strictEqual(app.otpCodeMatches("999999", hmacRow, "AUTH"), false, "Incorrect code rejected");
    assert.strictEqual(app.otpCodeMatches("554433", hmacRow, "ACCOUNT_DELETE"), false, "Mismatched purpose rejected (cross-purpose defense)");
    console.log(`[PASS] ${testCounter}. HMAC verification and cryptographic purpose separation fully verified.\n`);
    testCounter++;

    // ─────────────────────────────────────────────────────────────────
    // Group 8: OTP Log Security — Zero Code Leakage in Logs
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Zero OTP Code Leakage in Normal Twilio Send Mode ---`);
    process.env.NODE_ENV = "development";
    delete process.env.VERCEL;
    process.env.SERVER_SECRET = "secure_test_hmac_secret_key_1234567890";
    mockDb.simulateMissingColumn = false;
    if (app.resetOtpHashColumnAvailability) app.resetOtpHashColumnAvailability();

    // Start local ephemeral HTTP server
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const serverPort = server.address().port;

    const capturedLogs = [];
    const origLog = console.log;
    const origInfo = console.info;
    const origWarn = console.warn;
    const origError = console.error;

    const captureHook = (...args) => capturedLogs.push(args.map(String).join(" "));
    console.log = captureHook;
    console.info = captureHook;
    console.warn = captureHook;
    console.error = captureHook;

    let interceptedTwilioBody = null;
    let responseObj = null;

    try {
      // Mock Twilio client
      app.setTwilioClient({
        messages: {
          create: async (opts) => {
            interceptedTwilioBody = opts.body;
            return { sid: "SM_mock_test_123" };
          },
        },
      });

      // Post to /api/auth/send-otp
      const postData = JSON.stringify({ phone: "+14155559876" });
      await new Promise((resolve, reject) => {
        const req = http.request(
          `http://127.0.0.1:${serverPort}/api/auth/send-otp`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          },
          (res) => {
            let data = "";
            res.on("data", (chunk) => { data += chunk; });
            res.on("end", () => {
              try {
                responseObj = JSON.parse(data);
              } catch (_) {
                responseObj = { raw: data, status: res.statusCode };
              }
              resolve();
            });
          }
        );
        req.on("error", reject);
        req.write(postData);
        req.end();
      });

    } finally {
      console.log = origLog;
      console.info = origInfo;
      console.warn = origWarn;
      console.error = origError;
    }

    assert.ok(interceptedTwilioBody, "Twilio messages.create must be called in Twilio mode");
    const codeMatch = interceptedTwilioBody.match(/\b\d{6}\b/);
    assert.ok(codeMatch, "Twilio message body must contain 6-digit code");
    const actualSentCode = codeMatch[0];

    // Assert actual OTP is NEVER present in any logged string
    for (const logLine of capturedLogs) {
      assert.strictEqual(
        logLine.includes(actualSentCode),
        false,
        `Actual OTP code '${actualSentCode}' must NEVER appear in application logs! Offending log: ${logLine}`
      );
    }

    // Assert masked phone is present in logs
    const foundMaskedLog = capturedLogs.some((l) => l.includes("+14 ******9876"));
    assert.strictEqual(foundMaskedLog, true, "Application logs must retain useful masked phone '+14 ******9876'");
    console.log(`[PASS] ${testCounter}. Verified zero OTP leakage in Twilio logs; masked phone event logging verified.\n`);
    testCounter++;

    // ─────────────────────────────────────────────────────────────────
    // Group 9: Zero OTP Code Leakage in Mock Mode
    // ─────────────────────────────────────────────────────────────────
    console.log(`--- ${testCounter}. Zero OTP Code Leakage in Mock Mode ---`);
    capturedLogs.length = 0;
    mockInsertedRows.length = 0;
    app.setTwilioClient(null); // Switch to mock mode

    let capturedGeneratedCode = null;
    const origInsertSecureOtpRecord = app.insertSecureOtpRecord;
    app.insertSecureOtpRecord = async (params) => {
      if (params && params.code) {
        capturedGeneratedCode = String(params.code);
      }
      return origInsertSecureOtpRecord(params);
    };

    console.log = captureHook;
    console.info = captureHook;
    console.warn = captureHook;
    console.error = captureHook;

    let mockResponse = null;
    try {
      const postData = JSON.stringify({ phone: "+14155558833" });
      mockResponse = await new Promise((resolve, reject) => {
        const req = http.request(
          `http://127.0.0.1:${serverPort}/api/auth/send-otp`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(postData),
            },
          },
          (res) => {
            let data = "";
            res.on("data", (chunk) => { data += chunk; });
            res.on("end", () => resolve(JSON.parse(data)));
          }
        );
        req.on("error", reject);
        req.write(postData);
        req.end();
      });
    } finally {
      app.insertSecureOtpRecord = origInsertSecureOtpRecord;
      console.log = origLog;
      console.info = origInfo;
      console.warn = origWarn;
      console.error = origError;
      await new Promise((resolve) => server.close(resolve));
    }

    assert.strictEqual(mockResponse.success, true);
    assert.strictEqual(mockInsertedRows.length, 1);
    assert.ok(capturedGeneratedCode, "Must intercept generated OTP code via insertSecureOtpRecord");
    assert.match(capturedGeneratedCode, /^\d{6}$/, "Intercepted OTP code must be a 6-digit numeric string");

    // Assert that the generated OTP code is NEVER present in any logged string
    for (const logLine of capturedLogs) {
      assert.strictEqual(
        logLine.includes(capturedGeneratedCode),
        false,
        `Actual OTP code '${capturedGeneratedCode}' must NEVER appear in mock mode logs! Offending log: ${logLine}`
      );
    }

    const foundMockMaskedLog = capturedLogs.some((l) => l.includes("+14 ******8833"));
    assert.strictEqual(foundMockMaskedLog, true, "Mock mode logs must retain masked phone '+14 ******8833'");
    console.log(`[PASS] ${testCounter}. Verified zero OTP leakage in mock mode logs; masked phone event logging verified.\n`);

    console.log("==================================================================");
    console.log(`TOTAL TESTS: ${testCounter} | ALL ${testCounter} PASSED (100%)`);
    console.log("==================================================================");

    return true;

  } finally {
    process.env = originalEnv;
  }
}

if (require.main === module) {
  runOtpSecurityTests()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[FATAL] OTP security test failed:", err);
      process.exit(1);
    });
}

module.exports = { runOtpSecurityTests };
