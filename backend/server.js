require("dotenv").config();
if (!globalThis.WebSocket) {
  try {
    globalThis.WebSocket = require("ws");
  } catch (err) {
    const errorMsg =
      "[CRITICAL] A WebSocket implementation is required for Supabase Realtime in Node < 22, but the 'ws' package failed to load: " +
      (err && err.message ? err.message : String(err));
    console.error(errorMsg);
    throw new Error(errorMsg);
  }
}
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const twilio = require("twilio");
const Stripe = require("stripe");
const { generatePayoutInvoicePdf, generatePayoutInvoiceBuffer } = require("./lib/pdfInvoice");
const { sendCampaignEndedNotification, OFFICIAL_ADMIN_EMAIL } = require("./lib/emailService");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
// Security headers. This API returns JSON only — it renders no HTML and is never
// framed — so the policy can be maximally restrictive.
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  // Payment and account responses must never be cached by a proxy or browser.
  res.setHeader("Cache-Control", "no-store");
  res.removeHeader("X-Powered-By");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  next();
});
app.disable("x-powered-by");

// CORS: Allow production, preview, and local development origins
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Preview deployments of THIS project only.
//
// This used to be /^https:\/\/[a-z0-9-]+\.vercel\.app$/, which trusted every
// site on vercel.app — anyone can deploy one, so any attacker could obtain a
// trusted origin against an API that sends Access-Control-Allow-Credentials.
// The project slug keeps preview and branch URLs working
// (25-k-project-19gl.vercel.app, 25-k-project-git-<branch>-<team>.vercel.app)
// without extending that trust to strangers.
// Slug characters are restricted to what a Vercel project name can contain, so
// the value can be placed in a pattern without escaping surprises.
const VERCEL_PROJECT_SLUG = ((process.env.VERCEL_PROJECT_SLUG || "25-k-project")
  .trim()
  .toLowerCase()
  .match(/^[a-z0-9-]+$/) || ["25-k-project"])[0];

const vercelPreviewPattern = new RegExp(
  "^https://" + VERCEL_PROJECT_SLUG + "(-[a-z0-9-]+)?\\.vercel\\.app$",
  "i"
);

const isOriginAllowed = (origin) => {
  if (!origin) return true; // server-to-server, curl, mobile, same-origin
  if (allowedOrigins.includes(origin)) return true;
  if (vercelPreviewPattern.test(origin)) return true;
  // Production and preview Vercel apps
  if (/^https:\/\/25-k-project(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  // Allow official Arishu domain
  if (/^https:\/\/([a-z0-9-]+\.)?arishufilms\.com$/i.test(origin)) return true;
  // Allow local development ports
  if (/^https?:\/\/localhost(:\d+)?$/i.test(origin)) return true;
  if (/^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin)) return true;
  return false;
};

// ─────────────────────────────────────────────────────────────────────────────
// SAFE REDIRECT ORIGIN
//
// Stripe Checkout (success_url/cancel_url) and Connect onboarding
// (return_url/refresh_url) send the browser wherever these URLs point. The
// origin used to be taken straight from the request body, then the Origin or
// Referer header, all of which the caller controls — so a crafted request could
// land a creator on an attacker's page immediately after they finished
// Stripe-hosted identity verification, which is a convincing moment to phish.
//
// Anything not recognised by the CORS allowlist is replaced with the platform's
// own URL rather than honoured.
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_APP_ORIGIN = (
  process.env.PUBLIC_APP_URL ||
  (process.env.VERCEL || process.env.NODE_ENV === "production"
    ? "https://25-k-project-19gl.vercel.app"
    : "http://localhost:3000")
).replace(/\/+$/, "");

function normaliseOrigin(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

/**
 * Resolve the origin to build redirect URLs from, preferring the caller's
 * suggestion but only when it is one we already trust.
 */
function resolveSafeOrigin(req, clientOrigin) {
  const candidates = [
    normaliseOrigin(clientOrigin),
    normaliseOrigin(req.headers.origin),
    normaliseOrigin(req.headers.referer),
  ];
  for (const candidate of candidates) {
    if (candidate && isOriginAllowed(candidate)) return candidate;
  }
  const rejected = candidates.find(Boolean);
  if (rejected) {
    console.warn(`[Security] Rejected untrusted redirect origin: ${rejected}`);
  }
  return DEFAULT_APP_ORIGIN;
}

const corsOptions = {
  origin: (origin, cb) => {
    if (isOriginAllowed(origin)) {
      cb(null, true);
    } else {
      console.warn(`[CORS] Rejected origin: ${origin}`);
      cb(null, false);
    }
  },
  credentials: true,
  methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
    "x-cron-secret",
    "Cache-Control",
    "Pragma",
  ],
  exposedHeaders: ["Content-Disposition", "Content-Length", "Content-Type"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));


// Stripe webhook signature verification needs the ORIGINAL raw request bytes.
// express.json() would consume the stream first and hand the route a parsed
// object, which makes constructEvent() throw and every event fail with a 400.
// So the JSON parser must skip the webhook path entirely.
const RAW_BODY_PATHS = new Set(["/api/payments/stripe/webhook", "/api/stripe/webhook"]);
// Cap the body size. No endpoint here legitimately receives a large payload —
// media goes straight to Supabase Storage from the browser — so an oversized
// body is either a mistake or an attempt to exhaust memory.
const jsonParser = express.json({ limit: "64kb" });
app.use((req, res, next) => {
  if (RAW_BODY_PATHS.has(req.path)) return next();
  return jsonParser(req, res, next);
});

// ─────────────────────────────────────────────────────────────────────────────
// GENERIC RATE LIMITER
//
// Protects the endpoints that cost money or create records. Keyed by client IP,
// held in process memory: on serverless each instance keeps its own counters, so
// this raises the cost of an attack rather than making it impossible. The OTP
// limits are enforced against the database instead, because those must hold
// across instances.
// ─────────────────────────────────────────────────────────────────────────────
const rateBuckets = new Map();

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function rateLimit({ windowMs, max, name }) {
  return (req, res, next) => {
    const key = `${name}:${clientIp(req)}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    hits.push(now);
    rateBuckets.set(key, hits);

    // Opportunistic sweep so the map cannot grow without bound.
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (!v.length || now - v[v.length - 1] > windowMs) rateBuckets.delete(k);
      }
    }

    if (hits.length > max) {
      const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
      res.setHeader("Retry-After", String(retryAfter));
      console.warn(`Rate limit hit on ${name} from ${clientIp(req)}`);
      return res.status(429).json({ error: "Too many requests. Please try again shortly." });
    }
    return next();
  };
}

// Creating a checkout session writes a database row and calls Stripe.
const checkoutLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, name: "checkout" });
// Sending an OTP costs money at Twilio; the DB limiter handles per-phone abuse,
// this one handles a single host cycling through many numbers.
const otpLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, name: "otp" });
// Verification is the brute-force surface.
const verifyLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, name: "verify" });

// Initialize Supabase Admin Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  const missing = [];
  if (!supabaseUrl) missing.push("SUPABASE_URL");
  if (!supabaseServiceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  const errorMsg = `[FATAL] Missing required Supabase environment variable(s): ${missing.join(", ")}. Server cannot start without database credentials.`;
  console.error(errorMsg);
  throw new Error(errorMsg);
}

let supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});
// Ensure admin client is never bound to any residual user session
supabaseAdmin.auth.signOut().catch(() => {});

// Initialize Twilio Client
const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
const twilioWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER || "whatsapp:+14155238886";

let twilioClient;
if (twilioAccountSid && twilioAuthToken) {
  twilioClient = twilio(twilioAccountSid, twilioAuthToken);
} else {
  console.warn("WARNING: Twilio credentials are missing. Running in development/mock mode.");
}

// Initialize Stripe Client
// The publishable key is deliberately absent: this backend redirects to Stripe
// Checkout server-side and never renders a client-side Stripe element, so it has
// no use for one. Do not re-add it "for completeness".
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

// Helper to retrieve all configured Stripe webhook secrets (supports both Platform and Connect webhooks)
function getWebhookSecrets() {
  const secrets = [];
  if (process.env.STRIPE_PLATFORM_WEBHOOK_SECRET && !process.env.STRIPE_PLATFORM_WEBHOOK_SECRET.includes("REPLACE")) {
    secrets.push({ name: "STRIPE_PLATFORM_WEBHOOK_SECRET", secret: process.env.STRIPE_PLATFORM_WEBHOOK_SECRET.trim() });
  }
  if (process.env.STRIPE_CONNECT_WEBHOOK_SECRET && !process.env.STRIPE_CONNECT_WEBHOOK_SECRET.includes("REPLACE")) {
    secrets.push({ name: "STRIPE_CONNECT_WEBHOOK_SECRET", secret: process.env.STRIPE_CONNECT_WEBHOOK_SECRET.trim() });
  }
  if (process.env.STRIPE_WEBHOOK_SECRET && !process.env.STRIPE_WEBHOOK_SECRET.includes("REPLACE")) {
    process.env.STRIPE_WEBHOOK_SECRET.split(",").forEach(s => {
      const trimmed = s.trim();
      if (trimmed && !secrets.some(item => item.secret === trimmed)) {
        secrets.push({ name: "STRIPE_WEBHOOK_SECRET", secret: trimmed });
      }
    });
  }
  return secrets;
}

// ─────────────────────────────────────────────────────────────────────────────
// ARISHU FILMS STANDARD PLATFORM ACCOUNTING CURRENCY (USD ONLY)
// All campaigns, goals, raised balances, contributions, 1% commission,
// refunds, and creator accounting operate strictly in USD ($).
// The application does not perform multi-currency conversion or maintain FX tables.
// ─────────────────────────────────────────────────────────────────────────────
const PLATFORM_ACCOUNTING_CURRENCY = "USD";
const PLATFORM_CURRENCY = PLATFORM_ACCOUNTING_CURRENCY;
const PLATFORM_LOCALE = "en-US";

const CURRENCY_LIMITS = {
  USD: { min: 1, max: 25000, locale: "en-US" },
};

const formatMoney = (n) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(n) || 0);
};


const FUNDABLE_STATUSES = new Set([
  "Funding Live",
  "Submitted",
  "Approved",
  "Pre-Production",
  "Development",
]);

// Statuses an admin may move a campaign into, and what each one means.
const REVIEW_STATUSES = new Set([
  "Under Review", "Approved", "Rejected", "Funding Live", "Funded", "Closed",
]);

// Authoritative USD membership tiers ($1.00/mo, $10.00/yr)
const MEMBERSHIP_TIERS = {
  "Premium Monthly": { amount: Number(process.env.MEMBERSHIP_MONTHLY_PRICE_USD || 1.00), interval: "month" },
  "Premium Yearly":  { amount: Number(process.env.MEMBERSHIP_YEARLY_PRICE_USD || 10.00), interval: "year" },
};
const DEFAULT_MEMBERSHIP_TIER = "Premium Monthly";


let stripe;
if (stripeSecretKey && !stripeSecretKey.includes("REPLACE")) {
  // Pin the API version so a Stripe-side default change cannot alter response
  // shapes without a deliberate deploy.
  stripe = new Stripe(stripeSecretKey, { apiVersion: "2026-07-29.dahlia" });
  console.log("Stripe initialized in", stripeSecretKey.startsWith("sk_test") ? "TEST" : "LIVE", "mode.");
} else {
  console.warn("WARNING: Stripe credentials missing or placeholder. Payment endpoints disabled.");
}

// ─────────────────────────────────────────────────────────────────────────────
// OTP ABUSE CONTROLS
//
// A 6-digit code with a 5-minute window is trivially brute-forceable if guesses
// are unlimited, and an unthrottled send endpoint lets anyone spam a phone
// number and run up the Twilio bill. Both limits below are enforced against the
// database (not process memory) so they hold on serverless, where each request
// may land on a different instance.
// ─────────────────────────────────────────────────────────────────────────────
const OTP_TTL_MS            = 5 * 60 * 1000; // code lifetime
const OTP_MIN_RESEND_MS     = 60 * 1000;     // minimum gap between sends
const OTP_MAX_PER_15_MIN    = 3;
const OTP_MAX_PER_24_HOURS  = 10;
const OTP_MAX_ATTEMPTS      = 5;             // failed guesses before a code dies
const OTP_RETENTION_MS      = 24 * 60 * 60 * 1000;

// The attempts counter lives in whatsapp_otps.attempts, added by migration
// 0003. If that migration has not been applied yet the column is missing; we
// detect it once and fall back to leaving guesses uncounted rather than
// breaking login. Send-rate limiting works either way.
let otpAttemptsColumnAvailable = true;
let otpPurposeColumnAvailable = true;
function isMissingColumnError(err) {
  return !!err && (
    err.code === "PGRST204" ||
    err.code === "42703" ||
    (typeof err.message === "string" && (
      err.message.includes("does not exist") ||
      err.message.includes("schema cache") ||
      err.message.includes("attempts") ||
      err.message.includes("code_hash") ||
      err.message.includes("purpose") ||
      err.message.includes("stripe_")
    ))
  );
}

function isMissingTableError(err) {
  if (!err) return false;

  // Non-missing-table error codes must never be classified as missing table:
  // 57014 (query_canceled / statement_timeout)
  // 55P03 (lock_not_available)
  // 08000, 08003, 08006 (connection exceptions)
  // 42501 (insufficient_privilege)
  // 23505 (unique_violation)
  const NON_MISSING_TABLE_CODES = new Set(["57014", "55P03", "08000", "08003", "08006", "42501", "23505"]);
  if (err.code && NON_MISSING_TABLE_CODES.has(err.code)) {
    return false;
  }

  // Recognized PostgreSQL and PostgREST missing table codes
  if (err.code === "42P01" || err.code === "PGRST205") {
    return true;
  }

  // Fallback text check with strict evidence that relation/table does not exist
  if (typeof err.message === "string") {
    const msg = err.message.toLowerCase();
    // Exclude explicit timeouts, connection drops, query cancellations, or lock errors
    if (
      msg.includes("timeout") ||
      msg.includes("connection") ||
      msg.includes("canceling statement") ||
      msg.includes("query_canceled") ||
      msg.includes("statement timeout") ||
      msg.includes("lock")
    ) {
      return false;
    }
    return (
      (msg.includes("relation") && msg.includes("does not exist")) ||
      (msg.includes("could not find the table") && msg.includes("schema cache"))
    );
  }

  return false;
}

function isMissingFunctionError(err) {
  return !!err && (
    err.code === "42883" ||
    err.code === "PGRST202" ||
    (typeof err.message === "string" && (
      (err.message.includes("function") && err.message.includes("does not exist")) ||
      err.message.includes("Could not find the function") ||
      err.message.includes("record_creator_bank_payout")
    ))
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OTP STORAGE & PURPOSE SEPARATION
//
// Codes are stored as a keyed digest, never as readable text — see migration
// 0012. A bare SHA-256 would be useless protection here, because six digits is
// only a million candidates and a rainbow table settles it instantly. The HMAC
// key (SERVER_SECRET) lives in the environment, so a stolen database alone does
// not reveal a usable code.
//
// Distinct purposes (AUTH, PHONE_CHANGE_CURRENT, PHONE_CHANGE_NEW, ACCOUNT_DELETE,
// CAMPAIGN_DELETE) are bound directly into the HMAC digest calculation and
// stored in whatsapp_otps.purpose. This prevents cross-purpose reuse even if an
// attacker attempts to use a login OTP for account deletion.
// ─────────────────────────────────────────────────────────────────────────────
function getOtpHmacKey() {
  return (process.env.SERVER_SECRET || "").trim();
}
let otpHashColumnAvailable = true;

function hashOtpCode(code, purpose = "AUTH") {
  const key = getOtpHmacKey();
  if (!key) return null;
  const payload = purpose && purpose !== "AUTH" ? `${code}:${purpose}` : String(code);
  return crypto.createHmac("sha256", key).update(payload).digest("hex");
}

/**
 * Safely inserts an OTP record into public.whatsapp_otps.
 * Fail-closed policy:
 * - Plaintext storage is permitted ONLY when NODE_ENV === "development" AND VERCEL is unset.
 * - In any other environment (production, Vercel, staging, test, or undefined/unidentified):
 *   * Requires SERVER_SECRET (throws SERVER_SECRET_MISSING if unset).
 *   * Requires whatsapp_otps.code_hash column (throws OTP_HASH_COLUMN_MISSING if missing).
 *   * NEVER stores OTP code in plaintext under any circumstances.
 */
let isExecutingInsertSecureOtp = false;
async function insertSecureOtpRecord(params) {
  if (!isExecutingInsertSecureOtp && app.insertSecureOtpRecord && app.insertSecureOtpRecord !== insertSecureOtpRecord) {
    try {
      isExecutingInsertSecureOtp = true;
      return await app.insertSecureOtpRecord(params);
    } finally {
      isExecutingInsertSecureOtp = false;
    }
  }
  const { phone, code, purpose = "AUTH", userId = null, expiresAt } = params;
  const isDev = process.env.NODE_ENV === "development" && !process.env.VERCEL;
  const hmacKey = getOtpHmacKey();

  if (!hmacKey) {
    if (!isDev) {
      console.error("[SECURITY] Refusing to generate OTP: SERVER_SECRET is required in non-development environment.");
      const err = new Error("Authentication service configuration error: SERVER_SECRET is required.");
      err.statusCode = 500;
      err.code = "SERVER_SECRET_MISSING";
      throw err;
    }
    console.warn("[SECURITY WARNING] SERVER_SECRET is not set — verification codes stored in plaintext for local dev only.");
  }

  const codeHash = hmacKey ? hashOtpCode(code, purpose) : null;
  const otpRow = {
    phone,
    expires_at: expiresAt,
    verified: false,
    user_id: userId || null,
  };

  if (purpose && purpose !== "AUTH") {
    otpRow.purpose = purpose;
  }

  if (codeHash && otpHashColumnAvailable) {
    otpRow.code_hash = codeHash;
  } else if (isDev) {
    // Only permitted in isolated local development
    otpRow.code = code;
  } else {
    console.error("[SECURITY] Refusing to generate OTP: code_hash column or digest unavailable in non-development environment.");
    const err = new Error("Authentication database schema error: whatsapp_otps.code_hash column is missing.");
    err.statusCode = 500;
    err.code = "OTP_HASH_COLUMN_MISSING";
    throw err;
  }

  let { error: insertErr } = await supabaseAdmin.from("whatsapp_otps").insert(otpRow);

  if (insertErr && isMissingColumnError(insertErr)) {
    if (!isDev) {
      console.error("[SECURITY] whatsapp_otps schema error: code_hash column is missing in non-development database.");
      const err = new Error("Authentication database schema error: whatsapp_otps.code_hash column is missing.");
      err.statusCode = 500;
      err.code = "OTP_HASH_COLUMN_MISSING";
      throw err;
    }
    otpHashColumnAvailable = false;
    console.warn("[SCHEMA WARNING] whatsapp_otps.code_hash missing in local dev. Retrying plaintext insert.");
    delete otpRow.code_hash;
    delete otpRow.purpose;
    otpRow.code = code;
    ({ error: insertErr } = await supabaseAdmin.from("whatsapp_otps").insert(otpRow));
  }

  if (insertErr) {
    throw insertErr;
  }

  return { success: true };
}

/**
 * Constant-time comparison of a submitted code against a stored row, preferring
 * the digest and accepting a plaintext row only in isolated local development.
 * Never allows legacy plaintext verification in production or non-dev environments.
 */
function otpCodeMatches(submitted, row, purpose = "AUTH") {
  const candidate = String(submitted).trim();

  if (row.code_hash) {
    const digest = hashOtpCode(candidate, purpose);
    if (!digest) return false;
    const a = Buffer.from(digest);
    const b = Buffer.from(String(row.code_hash));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  // Legacy row written before migration 0012 / the matching deploy.
  // Permitted strictly in isolated local development; rejected in all other environments.
  if (row.code) {
    const isDev = process.env.NODE_ENV === "development" && !process.env.VERCEL;
    if (!isDev) {
      console.error("[SECURITY] Plaintext OTP verification rejected in non-development environment.");
      return false;
    }
    const a = Buffer.from(candidate);
    const b = Buffer.from(String(row.code));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  return false;
}

/**
 * Mask a phone number for display (e.g. +91 9876543210 -> +91 ******3210)
 * Keeps country code / prefix and last 4 digits.
 */
function maskPhoneNumber(phone) {
  if (!phone || typeof phone !== "string") return "";
  const cleaned = phone.trim().replace(/\s+/g, "");
  if (cleaned.length <= 6) return cleaned;
  const prefix = cleaned.slice(0, 3);
  const suffix = cleaned.slice(-4);
  return `${prefix} ******${suffix}`;
}

/**
 * Creates a cryptographically signed verification ticket (HMAC-SHA256).
 * Requires SERVER_SECRET; fails closed if unavailable.
 */
function createSignedTicket(payload, expiresInMs = 10 * 60 * 1000) {
  const secret = (process.env.SERVER_SECRET || "").trim();
  if (!secret) {
    throw new Error("SERVER_SECRET is required to create signed tickets.");
  }
  const data = {
    ...payload,
    exp: Date.now() + expiresInMs,
  };
  const jsonStr = JSON.stringify(data);
  const b64 = Buffer.from(jsonStr).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
  return `${b64}.${sig}`;
}

/**
 * Verifies a cryptographically signed verification ticket.
 * Requires SERVER_SECRET; fails closed if unavailable.
 */
function verifySignedTicket(ticket) {
  if (!ticket || typeof ticket !== "string" || !ticket.includes(".")) return null;
  const secret = (process.env.SERVER_SECRET || "").trim();
  if (!secret) {
    return null; // Fail closed if SERVER_SECRET is unavailable
  }
  const [b64, sig] = ticket.split(".");
  const expectedSig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
    if (Date.now() > data.exp) return null;
    return data;
  } catch (e) {
    return null;
  }
}

/**
 * Structured security audit logging
 */
async function logSecurityAudit(event, userId, details = {}, req = null) {
  const ipAddress = req?.headers ? (req.headers["x-forwarded-for"] || req.socket?.remoteAddress || null) : null;
  console.log(`[SECURITY_AUDIT] event=${event} userId=${userId || "anonymous"} details=${JSON.stringify(details)}`);

  // Never log sensitive data
  const safeDetails = { ...details };
  delete safeDetails.otp;
  delete safeDetails.code;
  delete safeDetails.password;
  delete safeDetails.secret;

  try {
    await supabaseAdmin.from("security_audit_logs").insert({
      user_id: userId || null,
      event,
      details: safeDetails,
      ip_address: typeof ipAddress === "string" ? ipAddress.split(",")[0].trim() : null,
    });
  } catch (err) {
    // Graceful fallback if table not yet created
    console.warn("Non-fatal: Could not insert security_audit_logs row:", err.message);
  }
}

// Returns { allowed: true } or { allowed: false, status, error }
async function enforceOtpSendRateLimit(phone) {
  const now = Date.now();
  const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();

  const { data: recent, error } = await supabaseAdmin
    .from("whatsapp_otps")
    .select("created_at")
    .eq("phone", phone)
    .gte("created_at", since24h)
    .order("created_at", { ascending: false });

  // Fail open on infrastructure errors — never lock a real user out because a
  // rate-limit lookup failed.
  if (error) {
    console.error("OTP rate-limit lookup failed (allowing request):", error.message);
    return { allowed: true };
  }

  const stamps = (recent || []).map((r) => new Date(r.created_at).getTime());

  if (stamps.length > 0 && now - stamps[0] < OTP_MIN_RESEND_MS) {
    const wait = Math.ceil((OTP_MIN_RESEND_MS - (now - stamps[0])) / 1000);
    return { allowed: false, status: 429, error: `Please wait ${wait} second${wait === 1 ? "" : "s"} before requesting another code.` };
  }
  if (stamps.filter((t) => now - t < 15 * 60 * 1000).length >= OTP_MAX_PER_15_MIN) {
    return { allowed: false, status: 429, error: "Too many verification codes requested. Please try again in 15 minutes." };
  }
  if (stamps.length >= OTP_MAX_PER_24_HOURS) {
    return { allowed: false, status: 429, error: "Daily verification code limit reached. Please try again tomorrow." };
  }
  return { allowed: true };
}

// Best-effort cleanup so the retained rows do not grow without bound.
async function purgeExpiredOtps(phone) {
  try {
    await supabaseAdmin
      .from("whatsapp_otps")
      .delete()
      .eq("phone", phone)
      .lt("created_at", new Date(Date.now() - OTP_RETENTION_MS).toISOString());
  } catch (err) {
    console.warn("Non-fatal: OTP cleanup failed:", err.message);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ACCOUNT PASSWORDS
//
// Passwords used to be HMAC-SHA256(SERVER_SECRET, phone). Because phone numbers
// are enumerable and semi-public, that made SERVER_SECRET a single master key to
// every account on the platform — and it fell back to a hardcoded literal when
// the variable was unset.
//
// Ownership is proved by the WhatsApp OTP, not by a password, so no password
// ever needs to be reproducible. Each one is now random, single-use, and rotated
// at every sign-in: the server mints a fresh secret, immediately exchanges it for
// a session, and never stores or transmits it. Nothing an attacker could learn
// from one account tells them anything about another.
//
// This needs no migration and no user action — the rotation overwrites whatever
// an existing account's password happens to be before signing in with it.
// ─────────────────────────────────────────────────────────────────────────────
function generateEphemeralPassword() {
  // 48 bytes of entropy, URL-safe, comfortably past any provider complexity rule.
  return crypto.randomBytes(48).toString("base64url") + "aA1!";
}

/**
 * Rotate the account's password to a fresh random value and return it, so the
 * caller can exchange it for a session straight away.
 */
async function rotatePasswordForSignIn(userId) {
  const password = generateEphemeralPassword();
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });
  if (error) throw new Error(`Could not prepare sign-in: ${error.message}`);
  return password;
}

// Endpoint: Send OTP to WhatsApp
app.post("/api/auth/send-otp", otpLimiter, async (req, res) => {
  const { phone, isRegistering, email } = req.body;

  if (!phone) {
    return res.status(400).json({ error: "Phone number is required." });
  }

  // Format: Ensure it has country code prefix
  const cleanPhone = phone.trim().replace(/\s+/g, "");
  if (!cleanPhone.startsWith("+")) {
    return res.status(400).json({ error: "Phone number must include country code (e.g., +91...)." });
  }

  try {
    // 1. Validate based on registration flow
    if (isRegistering) {
      if (!email) {
        return res.status(400).json({ error: "Email address is required for registration." });
      }

      const cleanEmail = email.trim().toLowerCase();

      // Check if phone number is already registered
      const { data: phoneProfile, error: phoneProfileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (phoneProfileError) {
        console.error("Database phone check error:", phoneProfileError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (phoneProfile) {
        return res.status(400).json({ error: "This phone number is already registered. Please sign in instead." });
      }

      // Check if email is already registered
      const { data: emailProfile, error: emailProfileError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (emailProfileError) {
        console.error("Database email check error:", emailProfileError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (emailProfile) {
        return res.status(400).json({ error: "This email address is already registered." });
      }

      // Clean up orphaned auth users (users in auth.users but not in profiles)
      try {
        const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
        if (listError) {
          console.error("Error listing users for cleanup:", listError);
        } else if (users) {
          const orphanedUser = users.find(u => u.phone === cleanPhone || u.email === cleanEmail);
          if (orphanedUser) {
            // Check if profile exists
            const { data: profile } = await supabaseAdmin
              .from("profiles")
              .select("id")
              .eq("id", orphanedUser.id)
              .maybeSingle();

            if (!profile) {
              console.log(`Found orphaned auth user ${orphanedUser.id} with phone ${maskPhoneNumber(cleanPhone)}. Deleting...`);
              const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(orphanedUser.id);
              if (deleteError) {
                console.error("Error deleting orphaned auth user:", deleteError);
              } else {
                console.log(`Successfully deleted orphaned user ${orphanedUser.id}`);
              }
            }
          }
        }
      } catch (cleanupErr) {
        console.error("Orphaned user cleanup failed:", cleanupErr);
      }
    } else {
      // Sign In Flow: Verify the user is registered
      const { data: profile, error: profileCheckError } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (profileCheckError) {
        console.error("Database profile check error:", profileCheckError);
        return res.status(500).json({ error: "Database verification failed." });
      }

      if (!profile) {
        return res.status(400).json({ error: "This phone number is not registered. Please register first." });
      }
    }

    // Throttle before generating or sending anything, so an attacker cannot
    // spam this phone number or run up the Twilio bill.
    const rateCheck = await enforceOtpSendRateLimit(cleanPhone);
    if (!rateCheck.allowed) {
      console.warn(`OTP send rate limit hit for ${maskPhoneNumber(cleanPhone)}`);
      return res.status(rateCheck.status).json({ error: rateCheck.error });
    }
    await purgeExpiredOtps(cleanPhone);

    // Generate 6-digit OTP using a cryptographically secure source.
    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

    // 2. Look up user_id for this phone (NULL for new registrations — profile not created yet)
    let linkedUserId = null;
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", cleanPhone)
      .maybeSingle();
    if (existingProfile) linkedUserId = existingProfile.id;

    // 3. Invalidate any previous OTP for this phone, then insert a fresh one.
    //    Previous rows are marked consumed rather than deleted so that recent
    //    send attempts stay countable for rate limiting (see enforceSendRateLimit).
    //    Only one code is ever usable at a time.
    await supabaseAdmin
      .from("whatsapp_otps")
      .update({ verified: true })
      .eq("phone", cleanPhone)
      .eq("verified", false);

    try {
      await insertSecureOtpRecord({
        phone: cleanPhone,
        code,
        purpose: "AUTH",
        userId: linkedUserId,
        expiresAt,
      });
    } catch (otpErr) {
      if (otpErr.code === "SERVER_SECRET_MISSING" || otpErr.code === "OTP_HASH_COLUMN_MISSING") {
        return res.status(500).json({ error: otpErr.message });
      }
      console.error("Database insert error:", otpErr);
      return res.status(500).json({ error: "Failed to generate OTP record." });
    }

    // 3. Send via Twilio WhatsApp Sandbox
    if (twilioClient) {
      try {
        await twilioClient.messages.create({
          body: `Your verification code is: ${code}`,
          from: twilioWhatsAppNumber,
          to: `whatsapp:${cleanPhone}`
        });
        console.log(`[Security] WhatsApp OTP sent to ${maskPhoneNumber(cleanPhone)}`);
      } catch (twilioError) {
        console.error("Twilio send error:", twilioError);
        const isDev = process.env.NODE_ENV === "development" && !process.env.VERCEL;
        if (isDev) {
          return res.status(500).json({ 
            error: "Failed to send WhatsApp message. Ensure you have opted in to the Twilio Sandbox.", 
            details: twilioError.message 
          });
        }
        return res.status(500).json({ 
          error: "Failed to deliver WhatsApp verification code. Please try again." 
        });
      }
    } else {
      // Dev mode fallback
      console.log(`[Security] [MOCK MODE] WhatsApp OTP generated for ${maskPhoneNumber(cleanPhone)}`);
    }

    // NEVER return the OTP in the HTTP response — a backend deployed without
    // Twilio credentials would otherwise hand out a valid code to any caller,
    // which is a complete authentication bypass.
    return res.json({
      success: true,
      message: twilioClient
        ? "OTP sent successfully to WhatsApp."
        : "[MOCK MODE] OTP generated successfully."
    });
  } catch (err) {
    console.error("Unexpected error in send-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// Endpoint: Verify OTP and Register/Login
app.post("/api/auth/verify-otp", verifyLimiter, async (req, res) => {
  const { phone, otp, fullName, email, role, isRegistering, agreementAccepted, agreementAcceptedAt } = req.body;

  if (!phone || !otp) {
    return res.status(400).json({ error: "Phone number and OTP code are required." });
  }

  const cleanPhone = phone.trim().replace(/\s+/g, "");

  try {
    // 1. Load the single live code for this phone — WITHOUT matching on the
    //    submitted value, so that a wrong guess can be counted against the
    //    attempt budget instead of being indistinguishable from "no code".
    const { data: liveRows, error: otpError } = await supabaseAdmin
      .from("whatsapp_otps")
      .select("*")
      .eq("phone", cleanPhone)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpError) {
      console.error("Database query error:", otpError);
      return res.status(500).json({ error: "Failed to verify OTP." });
    }

    const liveOtp = liveRows && liveRows.length > 0 ? liveRows[0] : null;
    if (!liveOtp) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    // Enforce the guess budget before comparing, so a burned code stays burned.
    const priorAttempts = Number(liveOtp.attempts || 0);
    if (otpAttemptsColumnAvailable && priorAttempts >= OTP_MAX_ATTEMPTS) {
      await supabaseAdmin
        .from("whatsapp_otps")
        .update({ verified: true })
        .eq("id", liveOtp.id);
      console.warn(`OTP attempt limit exceeded for ${maskPhoneNumber(cleanPhone)} — code invalidated.`);
      return res.status(429).json({
        error: "Too many incorrect attempts. Please request a new verification code.",
      });
    }

    // Constant-time compare so the check cannot be probed by timing.
    const codeMatches = otpCodeMatches(otp, liveOtp);

    if (!codeMatches) {
      if (otpAttemptsColumnAvailable) {
        const { error: incErr } = await supabaseAdmin
          .from("whatsapp_otps")
          .update({ attempts: priorAttempts + 1 })
          .eq("id", liveOtp.id);
        if (isMissingColumnError(incErr)) {
          otpAttemptsColumnAvailable = false;
          console.warn(
            "whatsapp_otps.attempts column not found — OTP guess limiting is DISABLED. " +
            "Apply migration 0003_otp_hardening.sql to enable it."
          );
        }
      }
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - (priorAttempts + 1));
      return res.status(400).json({
        error: otpAttemptsColumnAvailable && remaining > 0
          ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Invalid or expired verification code.",
      });
    }

    const matchedOtp = liveOtp;

    // Consume the code — single use.
    await supabaseAdmin
      .from("whatsapp_otps")
      .update({ verified: true })
      .eq("phone", cleanPhone);

    // 2. Determine if user exists in profiles
    const { data: profile, error: profileCheckError } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (profileCheckError) {
      console.error("Profile check error:", profileCheckError);
      return res.status(500).json({ error: "Profile verification failed." });
    }

    // A fresh random secret per sign-in; never derived, never reused, never stored.
    const ephemeralPassword = generateEphemeralPassword();

    // 3. User Registration Flow
    if (isRegistering) {
      if (!agreementAccepted) {
        return res.status(400).json({ error: "You must read and agree to the platform statement before creating an account." });
      }

      if (profile) {
        return res.status(400).json({ error: "This phone number is already registered. Please sign in instead." });
      }

      if (!fullName || !email || !role) {
        return res.status(400).json({ error: "Full Name, Email, and Role are required for registration." });
      }

      // Check if email is already taken
      const { data: emailProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", email.trim().toLowerCase())
        .maybeSingle();

      if (emailProfile) {
        return res.status(400).json({ error: "This email address is already registered." });
      }

      const acceptedTimestamp = agreementAcceptedAt || new Date().toISOString();

      // Create auth user with agreement consent tracked in metadata
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: email.trim().toLowerCase(),
        email_confirm: true,
        phone: cleanPhone,
        phone_confirm: true,
        password: ephemeralPassword,
        user_metadata: {
          full_name: fullName,
          agreement_accepted: true,
          agreement_accepted_at: acceptedTimestamp,
        }
      });

      if (authError) {
        console.error("Auth creation error:", authError);
        return res.status(400).json({ error: authError.message });
      }

      // Insert profile details (gracefully attempts to persist agreement_accepted_at if column exists)
      let { error: profileInsertError } = await supabaseAdmin
        .from("profiles")
        .insert({
          id: authData.user.id,
          full_name: fullName,
          email: email.trim().toLowerCase(),
          phone: cleanPhone,
          role: role,
          agreement_accepted_at: acceptedTimestamp
        });

      if (profileInsertError && isMissingColumnError(profileInsertError)) {
        ({ error: profileInsertError } = await supabaseAdmin
          .from("profiles")
          .insert({
            id: authData.user.id,
            full_name: fullName,
            email: email.trim().toLowerCase(),
            phone: cleanPhone,
            role: role
          }));
      }

      if (profileInsertError) {
        console.error("Profile insert error:", profileInsertError);
        // Clean up created user to prevent orphaned auth records
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
        return res.status(500).json({ error: "Failed to create user profile database record." });
      }

      // Sign in the user to obtain session, using an ephemeral unprivileged client
      // so the administrative client (supabaseAdmin) never has its auth context mutated.
      const userAuthClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: sessionData, error: sessionError } = await userAuthClient.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: ephemeralPassword
      });

      if (sessionError) {
        console.error("Sign in error post-registration:", sessionError);
        return res.status(500).json({ error: "Failed to sign in after registration." });
      }

      return res.json({
        success: true,
        session: sessionData.session,
        profile: {
          id: authData.user.id,
          full_name: fullName,
          email: email,
          phone: cleanPhone,
          role: role
        }
      });
    } 
    
    // 4. User Login Flow
    else {
      if (!profile) {
        return res.status(400).json({ error: "This phone number is not registered. Please register first." });
      }

      // Rotate this account's password to a fresh random value, then exchange it
      // for a session. Nothing about the password is derivable from the phone
      // number, and it is replaced again on the next sign-in.
      let loginPassword;
      try {
        loginPassword = await rotatePasswordForSignIn(profile.id);
      } catch (rotateErr) {
        console.error("Password rotation failed:", rotateErr.message);
        return res.status(500).json({ error: "Failed to sign in. Please try again." });
      }

      // Sign in the user to obtain session, using an ephemeral unprivileged client
      // so the administrative client (supabaseAdmin) never has its auth context mutated.
      const userAuthClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: sessionData, error: sessionError } = await userAuthClient.auth.signInWithPassword({
        email: profile.email,
        password: loginPassword
      });

      if (sessionError) {
        console.error("Sign in error:", sessionError);
        return res.status(400).json({ error: "Failed to sign in. Please try again." });
      }

      return res.json({
        success: true,
        session: sessionData.session,
        profile: profile
      });
    }

  } catch (err) {
    console.error("Unexpected error in verify-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred during verification." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATOR PROFILE REMOVAL HELPER
// ─────────────────────────────────────────────────────────────────────────────
const BUCKET_ACTOR_PHOTOS = "actor-photos";
const PORTFOLIO_FOLDERS = ["profile", "title-card", "portfolio"];

async function deletePortfolioStorageFiles(userId) {
  let removedTotal = 0;
  for (const subfolder of PORTFOLIO_FOLDERS) {
    const folderPath = `${userId}/${subfolder}`;
    try {
      const { data: subFiles, error: subErr } = await supabaseAdmin.storage
        .from(BUCKET_ACTOR_PHOTOS)
        .list(folderPath);

      if (subErr || !subFiles || subFiles.length === 0) continue;

      const subPaths = subFiles.map((f) => `${folderPath}/${f.name}`);
      const { error: removeErr } = await supabaseAdmin.storage
        .from(BUCKET_ACTOR_PHOTOS)
        .remove(subPaths);

      if (!removeErr) removedTotal += subPaths.length;
    } catch (err) {
      console.warn(`Portfolio storage cleanup notice for ${folderPath}:`, err.message);
    }
  }
  return removedTotal;
}

async function deleteCreatorProfile(userId, req = null) {
  console.log(`[Creator Profile] Removing actor_profiles & portfolio files for user: ${userId}`);

  // 1. Delete actor_payout_details for this profile
  await supabaseAdmin
    .from("actor_payout_details")
    .delete()
    .eq("profile_id", userId);

  // 2. Delete portfolio images from actor-photos bucket
  await deletePortfolioStorageFiles(userId);

  // 3. Delete actor_profiles row
  const { error: actorDeleteErr } = await supabaseAdmin
    .from("actor_profiles")
    .delete()
    .eq("user_id", userId);

  if (actorDeleteErr) {
    console.error("actor_profiles delete error:", actorDeleteErr);
    throw actorDeleteErr;
  }

  await logSecurityAudit("CREATOR_PROFILE_REMOVED", userId, {}, req);
  return true;
}

// Endpoint: Remove Public Creator Profile (actor_profiles + portfolio storage only)
// Preserves login account, general profile, and campaigns.
app.post("/api/creator/profile/remove", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    await deleteCreatorProfile(user.id, req);
    return res.json({
      success: true,
      message: "Public creator profile and portfolio removed. Your account and campaigns remain active.",
    });
  } catch (err) {
    console.error("Error removing creator profile:", err);
    return res.status(500).json({ error: "Failed to remove creator profile." });
  }
});

// Legacy backward-compatible route for profile removal
app.post("/api/auth/delete-account", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    await deleteCreatorProfile(user.id, req);
    return res.json({
      success: true,
      message: "Creator profile and all images deleted. Your account is still active.",
    });
  } catch (err) {
    console.error("Unexpected error in delete-account (profile removal):", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PHONE NUMBER CHANGE (TWO-STAGE VERIFICATION)
// ─────────────────────────────────────────────────────────────────────────────

// STEP 1 & 2: Send OTP to currently registered phone
app.post("/api/auth/phone/send-current-otp", otpLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { data: profile, error: pErr } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();

    const rawPhone = profile?.phone || user.phone;
    if (pErr || !rawPhone) {
      return res.status(400).json({ error: "No registered phone number found on your account." });
    }

    const cleanPhone = rawPhone.trim().replace(/\s+/g, "");
    const rateCheck = await enforceOtpSendRateLimit(cleanPhone);
    if (!rateCheck.allowed) {
      return res.status(rateCheck.status).json({ error: rateCheck.error });
    }
    await purgeExpiredOtps(cleanPhone);

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
    try {
      await insertSecureOtpRecord({
        phone: cleanPhone,
        code,
        purpose: "PHONE_CHANGE_CURRENT",
        userId: user.id,
        expiresAt,
      });
    } catch (insertErr) {
      if (insertErr.code === "SERVER_SECRET_MISSING" || insertErr.code === "OTP_HASH_COLUMN_MISSING") {
        return res.status(500).json({ error: insertErr.message });
      }
      console.error("Error inserting phone change OTP:", insertErr);
      return res.status(500).json({ error: "Failed to generate verification code." });
    }

    if (twilioClient) {
      try {
        await twilioClient.messages.create({
          body: `Your Arishu Films phone change verification code is: ${code}`,
          from: twilioWhatsAppNumber,
          to: `whatsapp:${cleanPhone}`,
        });
        console.log(`[Security] Current phone OTP sent to ${maskPhoneNumber(cleanPhone)}`);
      } catch (twErr) {
        console.error("Twilio send error:", twErr);
        return res.status(500).json({ error: "Failed to deliver WhatsApp verification code." });
      }
    } else {
      console.log(`[Security] [MOCK MODE] Current phone OTP generated for ${maskPhoneNumber(cleanPhone)}`);
    }

    await logSecurityAudit("PHONE_CHANGE_STARTED", user.id, { maskedPhone: maskPhoneNumber(cleanPhone) }, req);

    return res.json({
      success: true,
      message: `We sent a verification code to your registered phone number ending in ${cleanPhone.slice(-4)}.`,
      maskedPhone: maskPhoneNumber(cleanPhone),
    });
  } catch (err) {
    console.error("Error in send-current-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// STEP 2: Verify OTP for currently registered phone
app.post("/api/auth/phone/verify-current-otp", verifyLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { otp } = req.body;
  if (!otp) return res.status(400).json({ error: "Verification code is required." });

  try {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();

    const rawPhone = profile?.phone || user.phone;
    if (!rawPhone) {
      return res.status(400).json({ error: "No registered phone number found." });
    }

    const cleanPhone = rawPhone.trim().replace(/\s+/g, "");

    const { data: liveRows, error: otpErr } = await supabaseAdmin
      .from("whatsapp_otps")
      .select("*")
      .eq("phone", cleanPhone)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpErr || !liveRows || liveRows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const liveOtp = liveRows[0];
    const priorAttempts = Number(liveOtp.attempts || 0);
    if (otpAttemptsColumnAvailable && priorAttempts >= OTP_MAX_ATTEMPTS) {
      await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);
      return res.status(429).json({ error: "Too many incorrect attempts. Please request a new verification code." });
    }

    const codeMatches = otpCodeMatches(otp, liveOtp, "PHONE_CHANGE_CURRENT");
    if (!codeMatches) {
      if (otpAttemptsColumnAvailable) {
        await supabaseAdmin.from("whatsapp_otps").update({ attempts: priorAttempts + 1 }).eq("id", liveOtp.id);
      }
      return res.status(400).json({ error: "Incorrect verification code." });
    }

    // Mark current phone OTP consumed
    await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);

    // Issue cryptographic ticket for changing to new phone
    const ticket = createSignedTicket({
      userId: user.id,
      oldPhone: cleanPhone,
      purpose: "PHONE_CHANGE_CURRENT_VERIFIED",
    }, 10 * 60 * 1000);

    await logSecurityAudit("PHONE_CHANGE_VERIFIED", user.id, { step: "current_phone_verified" }, req);

    return res.json({
      success: true,
      message: "Current phone verified successfully.",
      ticket,
    });
  } catch (err) {
    console.error("Error in verify-current-otp:", err);
    return res.status(500).json({ error: "Verification failed." });
  }
});

// STEP 3: Send OTP to new phone number
app.post("/api/auth/phone/send-new-otp", otpLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { newPhone, ticket } = req.body;
  if (!newPhone || !ticket) {
    return res.status(400).json({ error: "New phone number and verification ticket are required." });
  }

  const ticketData = verifySignedTicket(ticket);
  if (!ticketData || ticketData.userId !== user.id || ticketData.purpose !== "PHONE_CHANGE_CURRENT_VERIFIED") {
    return res.status(403).json({ error: "Session expired or invalid verification state. Please restart phone verification." });
  }

  const cleanNewPhone = newPhone.trim().replace(/\s+/g, "");

  // Validate E.164 phone format
  if (!/^\+[1-9]\d{6,14}$/.test(cleanNewPhone)) {
    return res.status(400).json({ error: "Invalid phone number format. Please include country code (e.g. +91XXXXXXXXXX or +1XXXXXXXXXX)." });
  }

  if (cleanNewPhone === ticketData.oldPhone) {
    return res.status(400).json({ error: "The new phone number must be different from your current phone number." });
  }

  // Check uniqueness across profiles
  const { data: existingProfile } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("phone", cleanNewPhone)
    .maybeSingle();

  if (existingProfile && existingProfile.id !== user.id) {
    return res.status(400).json({ error: "This phone number is already registered to another account." });
  }

  const rateCheck = await enforceOtpSendRateLimit(cleanNewPhone);
  if (!rateCheck.allowed) {
    return res.status(rateCheck.status).json({ error: rateCheck.error });
  }
  await purgeExpiredOtps(cleanNewPhone);

  const code = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
    try {
      await insertSecureOtpRecord({
        phone: cleanNewPhone,
        code,
        purpose: "PHONE_CHANGE_NEW",
        userId: user.id,
        expiresAt,
      });
    } catch (insertErr) {
      if (insertErr.code === "SERVER_SECRET_MISSING" || insertErr.code === "OTP_HASH_COLUMN_MISSING") {
        return res.status(500).json({ error: insertErr.message });
      }
      console.error("Error inserting new phone OTP:", insertErr);
      return res.status(500).json({ error: "Failed to generate verification code." });
    }

  if (twilioClient) {
    try {
      await twilioClient.messages.create({
        body: `Your Arishu Films new phone verification code is: ${code}`,
        from: twilioWhatsAppNumber,
        to: `whatsapp:${cleanNewPhone}`,
      });
      console.log(`[Security] New phone OTP sent to ${maskPhoneNumber(cleanNewPhone)}`);
    } catch (twErr) {
      console.error("Twilio send error:", twErr);
      return res.status(500).json({ error: "Failed to deliver WhatsApp verification code." });
    }
  } else {
    console.log(`[Security] [MOCK MODE] New phone OTP generated for ${maskPhoneNumber(cleanNewPhone)}`);
  }

  return res.json({
    success: true,
    message: "We sent a verification code to your new phone number.",
  });
});

// STEP 4: Verify new phone OTP and update profile
app.post("/api/auth/phone/verify-new-otp", verifyLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { newPhone, otp, ticket } = req.body;
  if (!newPhone || !otp || !ticket) {
    return res.status(400).json({ error: "New phone number, verification code, and ticket are required." });
  }

  const ticketData = verifySignedTicket(ticket);
  if (!ticketData || ticketData.userId !== user.id || ticketData.purpose !== "PHONE_CHANGE_CURRENT_VERIFIED") {
    return res.status(403).json({ error: "Session expired or invalid verification state. Please restart phone verification." });
  }

  const cleanNewPhone = newPhone.trim().replace(/\s+/g, "");

  const { data: liveRows, error: otpErr } = await supabaseAdmin
    .from("whatsapp_otps")
    .select("*")
    .eq("phone", cleanNewPhone)
    .eq("verified", false)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1);

  if (otpErr || !liveRows || liveRows.length === 0) {
    return res.status(400).json({ error: "Invalid or expired verification code." });
  }

  const liveOtp = liveRows[0];
  const priorAttempts = Number(liveOtp.attempts || 0);
  if (otpAttemptsColumnAvailable && priorAttempts >= OTP_MAX_ATTEMPTS) {
    await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);
    return res.status(429).json({ error: "Too many incorrect attempts. Please request a new verification code." });
  }

  const codeMatches = otpCodeMatches(otp, liveOtp, "PHONE_CHANGE_NEW");
  if (!codeMatches) {
    if (otpAttemptsColumnAvailable) {
      await supabaseAdmin.from("whatsapp_otps").update({ attempts: priorAttempts + 1 }).eq("id", liveOtp.id);
    }
    return res.status(400).json({ error: "Incorrect verification code." });
  }

  // Mark OTP verified
  await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);

  // Update phone in profiles table
  const { error: profileUpdErr } = await supabaseAdmin
    .from("profiles")
    .update({ phone: cleanNewPhone, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (profileUpdErr) {
    console.error("Error updating phone in profiles:", profileUpdErr);
    return res.status(500).json({ error: "Failed to update phone number in profile." });
  }

  // Sync with Supabase Auth user record
  try {
    await supabaseAdmin.auth.admin.updateUserById(user.id, {
      phone: cleanNewPhone,
    });
  } catch (authErr) {
    console.warn("Non-fatal: could not sync phone to auth.users:", authErr.message);
  }

  await logSecurityAudit("PHONE_CHANGED", user.id, {
    oldPhone: maskPhoneNumber(ticketData.oldPhone),
    newPhone: maskPhoneNumber(cleanNewPhone),
  }, req);

  return res.json({
    success: true,
    message: "Phone number successfully updated.",
    phone: cleanNewPhone,
    maskedPhone: maskPhoneNumber(cleanNewPhone),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// CAMPAIGN FINANCIAL INTEGRITY & DELETION VERIFICATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Authoritative Backend Verification for Campaign Self-Service Deletion Eligibility.
 * 
 * Enforces strict financial, accounting, settlement, and ownership criteria:
 * 1. raised_amount = 0 (and backers_count = 0)
 * 2. No successful contributions exist (checks payments & payment_transactions)
 * 3. No pending payment exists (checks in-flight payments & payment_transactions)
 * 4. No unresolved refund exists (checks refunded/partially refunded payments & transactions)
 * 5. No settlement exists that requires preservation (checks campaign_payouts records)
 * 6. No Stripe transfer exists/in transit (checks campaign_payouts transfer IDs & transferring status)
 * 7. No creator payout is pending (checks campaign_payouts pending/approved status)
 * 8. Authenticated user owns the campaign (checks campaigns.creator_id === userId)
 */
async function verifyCampaignDeletionEligibility(campaignOrId, userOrId, dbOverrides = null) {
  let campaign = campaignOrId;
  const userId = typeof userOrId === "object" && userOrId !== null ? userOrId.id : userOrId;

  if (typeof campaignOrId === "string" || !campaignOrId?.creator_id) {
    const cid = typeof campaignOrId === "string" ? campaignOrId : campaignOrId?.id;
    const { data, error } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, status, creator_id, raised_amount, backers_count, cover_image_url, review_note")
      .eq("id", cid)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return {
        eligible: false,
        error: "Campaign not found.",
        statusCode: 404,
        blockReason: "CAMPAIGN_NOT_FOUND",
        campaign: null,
      };
    }
    campaign = data;
  }

  // 1. The authenticated user owns the campaign
  if (campaign.creator_id !== userId) {
    return {
      eligible: false,
      error: "Unauthorized. You can only delete your own campaigns.",
      statusCode: 403,
      blockReason: "NOT_CAMPAIGN_OWNER",
      campaign,
    };
  }

  // 2. Duplicate deletion guard: rejected safely if already deleted
  if (campaign.review_note === "DELETED_BY_CREATOR") {
    return {
      eligible: false,
      error: "This campaign has already been deleted.",
      statusCode: 400,
      blockReason: "CAMPAIGN_ALREADY_DELETED",
      campaign,
      statusNote: "Campaign already deleted",
      lifecycleStage: "CLOSED",
      financialStatusLabel: null,
    };
  }

  const raised = Number(campaign.raised_amount) || 0;
  const backers = Number(campaign.backers_count) || 0;

  let safePayments = [];
  let safeTransactions = [];
  let safePayouts = [];

  if (dbOverrides) {
    safePayments = dbOverrides.payments || [];
    safeTransactions = dbOverrides.transactions || [];
    safePayouts = dbOverrides.payouts || [];
  } else {
    // Query actual underlying financial tables in parallel
    const [
      { data: payments, error: payErr },
      { data: transactions, error: txnErr },
      { data: payouts, error: payoutErr },
    ] = await Promise.all([
      supabaseAdmin
        .from("payments")
        .select("id, status, amount, refunded_amount")
        .eq("campaign_id", campaign.id),
      supabaseAdmin
        .from("payment_transactions")
        .select("id, status, amount, refunded_accounting_amount, webhook_verified")
        .eq("campaign_id", campaign.id),
      supabaseAdmin
        .from("campaign_payouts")
        .select("id, status, stripe_transfer_id, stripe_transfer_status, stripe_transfer_error, admin_notes, paid_at, net_payout_amount, gross_amount, bank_transfer_reference")
        .eq("campaign_id", campaign.id),
    ]);

    if (payErr) console.warn(`[Financial Audit] Payments query warning for ${campaign.id}:`, payErr.message);
    if (txnErr) console.warn(`[Financial Audit] Transactions query warning for ${campaign.id}:`, txnErr.message);
    if (payoutErr) console.warn(`[Financial Audit] Payouts query warning for ${campaign.id}:`, payoutErr.message);

    safePayments = payments || [];
    safeTransactions = transactions || [];
    safePayouts = payouts || [];
  }

  // 1. raised_amount = 0 (and backers_count = 0)
  const hasFundsOnCampaign = raised > 0 || backers > 0;

  // 2. No successful contributions exist
  const successfulPayments = safePayments.filter(
    (p) => p.status === "success" || (!p.status && Number(p.amount) > 0)
  );
  const successfulTransactions = safeTransactions.filter(
    (t) => t.status === "captured" || t.status === "completed" || t.status === "success" || t.webhook_verified === true
  );
  const hasSuccessfulContributions = successfulPayments.length > 0 || successfulTransactions.length > 0;

  // 3. No pending payment exists.
  // Fail-closed policy: Treat pending payments as active unless proven to be stale abandoned drafts.
  // A pending transaction is considered legitimately active if:
  // - It has an active Stripe PaymentIntent (stripe_payment_intent_id)
  // - It was created within the last 24 hours (Stripe Checkout maximum session duration)
  // - Its creation timestamp is missing, unparseable, or invalid (fail closed to protect funds)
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

  const pendingPayments = safePayments.filter(
    (p) => (p.status === "pending" || p.status === "processing") && isPendingPaymentActive(p)
  );
  const pendingTransactions = safeTransactions.filter(
    (t) =>
      (t.status === "pending" ||
      t.status === "authorized" ||
      t.status === "processing" ||
      t.status === "requires_action" ||
      t.status === "requires_capture") &&
      isPendingPaymentActive(t)
  );
  const hasPendingPayments = pendingPayments.length > 0 || pendingTransactions.length > 0;

  // 4. No unresolved refund or dispute exists
  const refundPayments = safePayments.filter(
    (p) =>
      p.status === "refunded" ||
      p.status === "partially_refunded" ||
      p.status === "pending_refund" ||
      (Number(p.refunded_amount) || 0) > 0
  );
  const refundTransactions = safeTransactions.filter(
    (t) =>
      t.status === "refunded" ||
      t.status === "pending_refund" ||
      t.status === "refund_pending" ||
      (Number(t.refunded_accounting_amount) || 0) > 0
  );
  const hasRefunds = refundPayments.length > 0 || refundTransactions.length > 0;
  const hasUnresolvedRefunds =
    refundPayments.some((p) => p.status === "pending_refund") ||
    refundTransactions.some((t) => t.status === "pending_refund" || t.status === "refund_pending");

  const hasDisputes =
    safePayments.some(
      (p) =>
        p.status === "disputed" ||
        Boolean(p.dispute_status) ||
        p.dispute_status === "needs_response" ||
        p.dispute_status === "under_review" ||
        Boolean(p.dispute_id)
    ) ||
    safeTransactions.some(
      (t) =>
        t.status === "disputed" ||
        Boolean(t.dispute_status) ||
        Boolean(t.dispute_id)
    );

  const hasUnresolvedDisputesOrRefunds = hasUnresolvedRefunds || hasDisputes;

  // 5. Stripe transfer & settlement status
  const stripeTransfersInTransit = safePayouts.filter(
    (p) =>
      p.status === "in_transit" ||
      p.stripe_transfer_status === "transferring" ||
      p.stripe_transfer_status === "in_transit"
  );
  const stripeTransfersExisting = safePayouts.filter(
    (p) =>
      Boolean(p.stripe_transfer_id) ||
      p.stripe_transfer_status === "transferred"
  );
  const hasStripeTransfers = stripeTransfersInTransit.length > 0 || stripeTransfersExisting.length > 0;

  const pendingPayouts = safePayouts.filter(
    (p) =>
      p.status === "pending" ||
      p.status === "approved" ||
      p.status === "in_transit" ||
      p.stripe_transfer_status === "transferring"
  );
  const hasPendingPayouts = pendingPayouts.length > 0;

  const settlementsPreserved = safePayouts.filter(
    (p) =>
      p.status === "paid" ||
      p.status === "approved" ||
      Boolean(p.stripe_transfer_id) ||
      (Number(p.net_payout_amount) || 0) > 0 ||
      (Number(p.gross_amount) || 0) > 0
  );
  const hasSettlements = settlementsPreserved.length > 0;

  const hasFinancialHistory =
    hasFundsOnCampaign ||
    hasSuccessfulContributions ||
    hasPendingPayments ||
    hasRefunds ||
    hasDisputes ||
    hasSettlements ||
    hasStripeTransfers;

  const isClosed = campaign.status === "Closed" || campaign.status === "Completed";

  // Check for payout failure requiring resolution
  const hasPayoutFailure = safePayouts.some(
    (p) =>
      p.status === "failed" ||
      p.status === "rejected" ||
      p.stripe_transfer_status === "failed" ||
      Boolean(p.stripe_transfer_error) ||
      (p.admin_notes && p.admin_notes.toLowerCase().includes("fail"))
  );

  // Check for completed bank payout (payout.paid confirmed to creator bank)
  const hasCompletedBankPayout =
    safePayouts.length > 0 &&
    safePayouts.every(
      (p) =>
        p.status === "paid" &&
        Boolean(p.paid_at) &&
        (Boolean(p.stripe_transfer_id) || Boolean(p.bank_transfer_reference) || p.stripe_transfer_status === "transferred")
    );

  let eligible = true;
  let blockReason = null;
  let error = null;
  let statusNote = "Eligible for deletion";
  let financialStatusLabel = null;
  let lifecycleStage = isClosed ? "CLOSED" : (campaign.status || "ACTIVE");
  let inTransit = false;

  if (!hasFinancialHistory) {
    // Stage 1 / Unfunded: Clean $0 campaign with no financial history
    eligible = true;
    blockReason = null;
    error = null;
    statusNote = "Eligible for deletion";
    lifecycleStage = isClosed ? "CLOSED" : (campaign.status || "ACTIVE");
    financialStatusLabel = "No financial activity";
    inTransit = false;
  } else if (!isClosed) {
    // Campaign has financial history but is NOT closed: strictly block deletion
    eligible = false;
    inTransit = hasPendingPayments || stripeTransfersInTransit.length > 0 || hasPendingPayouts;
    lifecycleStage = campaign.status || "ACTIVE";
    financialStatusLabel = "Active campaign";

    if (stripeTransfersInTransit.length > 0 || hasPendingPayouts) {
      blockReason = "PAYOUT_IN_TRANSIT";
      error = "This campaign cannot currently be deleted because a creator payout or Stripe transfer is in progress.";
      statusNote = "Payout transaction in transit — deletion unavailable";
    } else if (hasPendingPayments) {
      blockReason = "PENDING_PAYMENT_EXISTS";
      error = "This campaign has an in-flight pending payment transaction and cannot be deleted.";
      statusNote = "Pending payment in progress — deletion unavailable";
    } else if (hasFundsOnCampaign || hasSuccessfulContributions) {
      blockReason = "CAMPAIGN_HAS_CONTRIBUTIONS";
      error = "This campaign has received contributions and cannot be deleted. Close it instead — financial records must remain intact.";
      statusNote = `Contributions received ($${raised.toFixed(2)}) — financial records retained`;
    } else if (hasRefunds) {
      blockReason = "UNRESOLVED_REFUND_EXISTS";
      error = "This campaign contains refund transaction records that must be preserved for financial auditing.";
      statusNote = "Refund transaction history on record — campaign must be preserved";
    } else if (hasSettlements || stripeTransfersExisting.length > 0) {
      blockReason = "SETTLEMENT_EXISTS";
      error = "Financial settlement records exist for this campaign and must be preserved for platform accounting.";
      statusNote = "Settlement records on record — campaign must be preserved";
    }
  } else {
    // Campaign IS CLOSED and HAS FINANCIAL HISTORY: Evaluate 6 lifecycle states
    if (hasPendingPayments) {
      eligible = false;
      blockReason = "PENDING_PAYMENT_EXISTS";
      error = "This campaign has an in-flight pending payment transaction and cannot be deleted.";
      statusNote = "Pending payment in progress — deletion unavailable";
      lifecycleStage = "TRANSFER_PENDING";
      financialStatusLabel = "Settlement in progress";
      inTransit = true;
    } else if (hasUnresolvedDisputesOrRefunds) {
      eligible = false;
      blockReason = hasDisputes ? "UNRESOLVED_DISPUTES" : "UNRESOLVED_REFUND_EXISTS";
      error = hasDisputes
        ? "This campaign has an unresolved dispute or chargeback and cannot be deleted."
        : "This campaign contains pending refund transactions that must be resolved before deletion.";
      statusNote = hasDisputes
        ? "Unresolved dispute in progress — deletion unavailable"
        : "Unresolved refund in progress — deletion unavailable";
      lifecycleStage = "TRANSFER_PENDING";
      financialStatusLabel = "Settlement in progress";
      inTransit = true;
    } else if (hasPayoutFailure) {
      // Stage 6: PAYOUT_FAILED
      eligible = false;
      blockReason = "PAYOUT_FAILED";
      error = "Creator Stripe payout failed and requires resolution before deletion.";
      statusNote = "Payout failed — resolve the payout issue in Stripe before deleting this campaign.";
      lifecycleStage = "PAYOUT_FAILED";
      financialStatusLabel = "Payout failed";
      inTransit = false;
    } else if (hasCompletedBankPayout) {
      // Stage 5: PAYOUT_PAID (Stripe webhook payout.paid confirmed payout was successfully sent to creator bank)
      eligible = true;
      blockReason = null;
      error = null;
      statusNote = "Payout completed — eligible for deletion";
      lifecycleStage = "PAYOUT_PAID";
      financialStatusLabel = "Payout completed";
      inTransit = false;
    } else if (stripeTransfersExisting.length > 0) {
      // Stage 4: PAYOUT_PENDING / Stage 3: TRANSFER_PAID (Funds transferred to Stripe, awaiting bank payout)
      eligible = false;
      const isBankPayoutPending = safePayouts.some(
        (p) =>
          p.bank_transfer_reference &&
          p.bank_transfer_reference.startsWith("po_") &&
          (p.status === "in_transit" || p.status === "payout_pending")
      );

      if (isBankPayoutPending) {
        lifecycleStage = "PAYOUT_PENDING";
        financialStatusLabel = "Payout pending";
        blockReason = "PAYOUT_PENDING";
        error = "Creator payout to external bank account is still pending confirmation (awaiting Stripe payout.paid).";
        statusNote = "Payout pending — deletion will be available after Stripe confirms the payout.";
      } else {
        lifecycleStage = "TRANSFER_PAID";
        financialStatusLabel = "Transferred to Stripe";
        blockReason = "TRANSFER_PAID";
        error = "Funds have been transferred to your Stripe connected account; deletion will be available after Stripe confirms the payout.";
        statusNote = "Transferred to Stripe — deletion will be available after Stripe confirms the payout.";
      }
      inTransit = true;
    } else {
      // Stage 2: TRANSFER_PENDING / IN_TRANSIT (Platform has not completed creator transfer)
      eligible = false;
      blockReason = "TRANSFER_PENDING";
      error = "Platform settlement and Stripe transfer have not yet been completed.";
      statusNote = "Settlement in progress — deletion will be available after funds are transferred.";
      lifecycleStage = "TRANSFER_PENDING";
      financialStatusLabel = "Settlement in progress";
      inTransit = true;
    }
  }

  return {
    eligible,
    campaign,
    blockReason,
    error,
    statusCode: eligible ? 200 : 400,
    raised,
    backers,
    paymentCount: safePayments.length,
    transactionCount: safeTransactions.length,
    payoutCount: safePayouts.length,
    hasFinancialHistory,
    inTransit,
    statusNote,
    financialStatusLabel,
    lifecycleStage,
    financialSummary: {
      raisedAmount: raised,
      backersCount: backers,
      paymentsCount: safePayments.length,
      transactionsCount: safeTransactions.length,
      payoutsCount: safePayouts.length,
      successfulPayments: successfulPayments.length,
      successfulTransactions: successfulTransactions.length,
      pendingPayments: pendingPayments.length,
      pendingTransactions: pendingTransactions.length,
      refundPayments: refundPayments.length,
      refundTransactions: refundTransactions.length,
      stripeTransfersInTransit: stripeTransfersInTransit.length,
      stripeTransfersExisting: stripeTransfersExisting.length,
      pendingPayouts: pendingPayouts.length,
      settlementsPreserved: settlementsPreserved.length,
    },
  };
}

/**
 * Authoritative Evaluation of Full Account Deletion Eligibility across all user campaigns.
 * Shared between GET /api/account/delete-preview, OTP verification, and automated tests.
 */
async function auditAccountDeletionState(campaigns, userId, overridesMap = null) {
  const detailedCampaigns = [];
  let hasFundsAny = false;
  let hasInTransitAny = false;
  let firstBlockedAudit = null;

  for (const camp of (campaigns || [])) {
    const overrides = overridesMap ? overridesMap[camp.id] : null;
    const audit = await verifyCampaignDeletionEligibility(camp, userId, overrides);

    if (audit.hasFinancialHistory) hasFundsAny = true;
    if (audit.inTransit) hasInTransitAny = true;
    if (!audit.eligible && !firstBlockedAudit) {
      firstBlockedAudit = audit;
    }

    detailedCampaigns.push({
      id: camp.id,
      title: camp.title,
      status: camp.status,
      raisedAmount: audit.raised,
      backersCount: audit.backers,
      paymentCount: audit.paymentCount,
      hasContributions: audit.hasFinancialHistory,
      inTransit: audit.inTransit,
      statusNote: audit.statusNote,
    });
  }

  let eligible = true;
  let blockReason = null;
  let message = "Your account is eligible for permanent deletion.";

  if (hasInTransitAny) {
    eligible = false;
    blockReason = "PAYOUT_IN_TRANSIT";
    message = "Your account cannot currently be deleted because one or more campaign financial operations are still being processed.";
  } else if (hasFundsAny) {
    eligible = false;
    blockReason = "CAMPAIGNS_HAVE_FUNDS";
    message = "Your account cannot currently be deleted because you have campaigns that have received contributions or financial records that must be preserved.";
  }

  return {
    eligible,
    blockReason,
    message,
    campaigns: detailedCampaigns,
    firstBlockedAudit,
    canRequestOtp: eligible,
    canDelete: eligible,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// ACCOUNT DELETION SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/account/delete-preview
// Audits user's campaigns, funds raised, and financial processing eligibility.
app.get("/api/account/delete-preview", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone, full_name, email, stripe_account_id")
      .eq("id", user.id)
      .maybeSingle();

    const cleanPhone = profile?.phone || user.phone || "";

    const { data: campaigns, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, status, creator_id, raised_amount, backers_count, goal_amount, created_at")
      .eq("creator_id", user.id);

    if (campErr) throw campErr;

    const auditState = await auditAccountDeletionState(campaigns || [], user.id);

    return res.json({
      eligible: auditState.eligible,
      blockReason: auditState.blockReason,
      message: auditState.message,
      maskedPhone: maskPhoneNumber(cleanPhone),
      campaigns: auditState.campaigns,
      stripeConnected: Boolean(profile?.stripe_account_id),
    });
  } catch (err) {
    console.error("Error in delete-preview:", err);
    return res.status(500).json({ error: "Failed to inspect account status." });
  }
});

// POST /api/account/request-delete-otp
// Sends OTP to user's registered phone for account deletion.
app.post("/api/account/request-delete-otp", otpLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();

    const cleanPhone = (profile?.phone || user.phone || "").trim().replace(/\s+/g, "");
    if (!cleanPhone) {
      return res.status(400).json({ error: "No registered phone number found on account." });
    }

    // Safety checks on all campaigns
    const { data: campaigns } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, status, creator_id, raised_amount, backers_count")
      .eq("creator_id", user.id);

    for (const camp of (campaigns || [])) {
      const audit = await verifyCampaignDeletionEligibility(camp, user.id);
      if (!audit.eligible) {
        return res.status(400).json({
          error: audit.error || "Account deletion is blocked because you own campaigns with financial records.",
          blockReason: audit.blockReason || "CAMPAIGNS_HAVE_FUNDS",
        });
      }
    }

    const rateCheck = await enforceOtpSendRateLimit(cleanPhone);
    if (!rateCheck.allowed) {
      return res.status(rateCheck.status).json({ error: rateCheck.error });
    }
    await purgeExpiredOtps(cleanPhone);

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
    try {
      await insertSecureOtpRecord({
        phone: cleanPhone,
        code,
        purpose: "ACCOUNT_DELETE",
        userId: user.id,
        expiresAt,
      });
    } catch (insertErr) {
      if (insertErr.code === "SERVER_SECRET_MISSING" || insertErr.code === "OTP_HASH_COLUMN_MISSING") {
        return res.status(500).json({ error: insertErr.message });
      }
      console.error("Error inserting account delete OTP:", insertErr);
      return res.status(500).json({ error: "Failed to generate verification code." });
    }

    if (twilioClient) {
      try {
        await twilioClient.messages.create({
          body: `Your Arishu Films ACCOUNT DELETION verification code is: ${code}. Warning: this will permanently delete your account.`,
          from: twilioWhatsAppNumber,
          to: `whatsapp:${cleanPhone}`,
        });
        console.log(`[Security] Account delete OTP sent to ${maskPhoneNumber(cleanPhone)}`);
      } catch (twErr) {
        console.error("Twilio send error:", twErr);
        return res.status(500).json({ error: "Failed to deliver WhatsApp verification code." });
      }
    } else {
      console.log(`[Security] [MOCK MODE] Account delete OTP generated for ${maskPhoneNumber(cleanPhone)}`);
    }

    await logSecurityAudit("ACCOUNT_DELETE_REQUESTED", user.id, { maskedPhone: maskPhoneNumber(cleanPhone) }, req);

    return res.json({
      success: true,
      message: `We sent a verification code to your registered phone number ending in ${cleanPhone.slice(-4)}.`,
      maskedPhone: maskPhoneNumber(cleanPhone),
    });
  } catch (err) {
    console.error("Error in request-delete-otp:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// POST /api/account/delete
// Permanently deletes account after strict confirmation, OTP verification, and financial safety checks.
app.post("/api/account/delete", verifyLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { confirmation, otp } = req.body;
  if (!confirmation || confirmation.trim() !== "CONFIRM") {
    return res.status(400).json({ error: "You must type CONFIRM exactly to proceed with account deletion." });
  }
  if (!otp) {
    return res.status(400).json({ error: "Verification code is required." });
  }

  try {
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone, stripe_account_id")
      .eq("id", user.id)
      .maybeSingle();

    const cleanPhone = (profile?.phone || user.phone || "").trim().replace(/\s+/g, "");

    // Verify OTP
    const { data: liveRows, error: otpErr } = await supabaseAdmin
      .from("whatsapp_otps")
      .select("*")
      .eq("phone", cleanPhone)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpErr || !liveRows || liveRows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const liveOtp = liveRows[0];
    const priorAttempts = Number(liveOtp.attempts || 0);
    if (otpAttemptsColumnAvailable && priorAttempts >= OTP_MAX_ATTEMPTS) {
      await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);
      return res.status(429).json({ error: "Too many incorrect attempts. Please request a new verification code." });
    }

    const codeMatches = otpCodeMatches(otp, liveOtp, "ACCOUNT_DELETE");
    if (!codeMatches) {
      if (otpAttemptsColumnAvailable) {
        await supabaseAdmin.from("whatsapp_otps").update({ attempts: priorAttempts + 1 }).eq("id", liveOtp.id);
      }
      return res.status(400).json({ error: "Incorrect verification code." });
    }

    // Mark OTP verified
    await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);

    await logSecurityAudit("ACCOUNT_DELETE_VERIFIED", user.id, {}, req);

    // Strict Backend Financial Safety Check on all campaigns
    const { data: userCampaigns } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, status, creator_id, raised_amount, backers_count, cover_image_url")
      .eq("creator_id", user.id);

    for (const camp of (userCampaigns || [])) {
      const audit = await verifyCampaignDeletionEligibility(camp, user.id);
      if (!audit.eligible) {
        return res.status(400).json({
          error: `Account deletion cannot proceed: campaign "${camp.title}" cannot be deleted (${audit.error}). Financial transaction and settlement records must be preserved.`,
          blockReason: audit.blockReason || "CAMPAIGNS_HAVE_FUNDS",
        });
      }
    }

    // Safe Deletion Execution:
    // 1. Delete all $0 campaigns and their cover photos from storage
    for (const camp of (userCampaigns || [])) {
      if (camp.cover_image_url) {
        try {
          const marker = "/public/actor-photos/";
          const idx = camp.cover_image_url.indexOf(marker);
          if (idx !== -1) {
            const filePath = decodeURIComponent(camp.cover_image_url.substring(idx + marker.length));
            await supabaseAdmin.storage.from(BUCKET_ACTOR_PHOTOS).remove([filePath]);
          }
        } catch (storageErr) {
          console.warn("Could not remove campaign cover file:", storageErr.message);
        }
      }
      await supabaseAdmin.from("campaigns").delete().eq("id", camp.id).eq("creator_id", user.id);
    }

    // 2. Clean up creator portfolio storage and actor profiles
    await deleteCreatorProfile(user.id, req);

    // 3. Disconnect Stripe Connect Standard account if present
    if (profile?.stripe_account_id) {
      console.log(`[Account Delete] De-authorizing Stripe Connect account ${profile.stripe_account_id}`);
      try {
        if (stripe && process.env.STRIPE_CLIENT_ID) {
          await stripe.oauth.deauthorize({
            client_id: process.env.STRIPE_CLIENT_ID,
            stripe_user_id: profile.stripe_account_id,
          });
        }
      } catch (stripeDeauthErr) {
        console.warn("Non-fatal Stripe deauthorize notice:", stripeDeauthErr.message);
      }
    }

    // 4. Delete user profile and Supabase Auth user record
    await supabaseAdmin.from("profiles").delete().eq("id", user.id);
    const { error: delAuthErr } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (delAuthErr) {
      console.warn("Non-fatal: Could not delete Supabase Auth user:", delAuthErr.message);
    }

    await logSecurityAudit("ACCOUNT_DELETED", user.id, { email: user.email }, req);

    return res.json({
      success: true,
      message: "Your Arishu Films account and associated creator data have been permanently deleted.",
    });
  } catch (err) {
    console.error("Error executing account deletion:", err);
    return res.status(500).json({ error: "Failed to complete account deletion." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CAMPAIGN DELETION SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/creator/campaigns/:id/deletion-eligibility
// Returns authoritative deletion eligibility and financial lifecycle state for a campaign
app.get("/api/creator/campaigns/:id/deletion-eligibility", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;
  try {
    const audit = await verifyCampaignDeletionEligibility(campaignId, user.id);
    const status = (audit.statusCode === 404 || audit.statusCode === 403) ? audit.statusCode : 200;
    return res.status(status).json({
      eligible: audit.eligible,
      campaignId,
      campaignTitle: audit.campaign?.title || null,
      blockReason: audit.blockReason,
      error: audit.error,
      statusNote: audit.statusNote,
      financialStatusLabel: audit.financialStatusLabel,
      lifecycleStage: audit.lifecycleStage,
      hasFinancialHistory: audit.hasFinancialHistory,
      raisedAmount: audit.raised,
      backersCount: audit.backers,
    });
  } catch (err) {
    console.error("Error checking campaign deletion eligibility:", err);
    return res.status(500).json({ error: "Could not check campaign deletion eligibility." });
  }
});

// POST /api/creator/campaigns/:id/request-delete-otp
// Sends OTP to creator's registered phone for campaign deletion after verifying eligibility.
app.post("/api/creator/campaigns/:id/request-delete-otp", otpLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;

  try {
    const audit = await verifyCampaignDeletionEligibility(campaignId, user.id);
    if (!audit.eligible) {
      return res.status(audit.statusCode || 400).json({
        error: audit.error,
        blockReason: audit.blockReason,
      });
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();

    const cleanPhone = (profile?.phone || user.phone || "").trim().replace(/\s+/g, "");
    if (!cleanPhone) {
      return res.status(400).json({ error: "No registered phone number found on account." });
    }

    const rateCheck = await enforceOtpSendRateLimit(cleanPhone);
    if (!rateCheck.allowed) {
      return res.status(rateCheck.status).json({ error: rateCheck.error });
    }
    await purgeExpiredOtps(cleanPhone);

    const code = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
    try {
      await insertSecureOtpRecord({
        phone: cleanPhone,
        code,
        purpose: "CAMPAIGN_DELETE",
        userId: user.id,
        expiresAt,
      });
    } catch (insertErr) {
      if (insertErr.code === "SERVER_SECRET_MISSING" || insertErr.code === "OTP_HASH_COLUMN_MISSING") {
        return res.status(500).json({ error: insertErr.message });
      }
      console.error("Error inserting campaign delete OTP:", insertErr);
      return res.status(500).json({ error: "Failed to generate verification code." });
    }

    if (twilioClient) {
      try {
        await twilioClient.messages.create({
          body: `Your Arishu Films CAMPAIGN DELETION verification code is: ${code}`,
          from: twilioWhatsAppNumber,
          to: `whatsapp:${cleanPhone}`,
        });
        console.log(`[Security] Campaign delete OTP sent to ${maskPhoneNumber(cleanPhone)}`);
      } catch (twErr) {
        console.error("Twilio send error:", twErr);
        return res.status(500).json({ error: "Failed to deliver WhatsApp verification code." });
      }
    } else {
      console.log(`[Security] [MOCK MODE] Campaign delete OTP generated for ${maskPhoneNumber(cleanPhone)}`);
    }

    await logSecurityAudit("CAMPAIGN_DELETE_REQUESTED", user.id, { campaignId: audit.campaign.id }, req);

    return res.json({
      success: true,
      message: `We sent a verification code to your registered phone number ending in ${cleanPhone.slice(-4)}.`,
      maskedPhone: maskPhoneNumber(cleanPhone),
      hasContributions: audit.hasFinancialHistory,
      raisedAmount: audit.raised,
      financialStatusLabel: audit.financialStatusLabel,
      lifecycleStage: audit.lifecycleStage,
    });
  } catch (err) {
    console.error("Error in request-delete-otp for campaign:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// POST /api/creator/campaigns/:id/delete
// Verifies OTP and permanently deletes or hides an eligible campaign.
// Clean $0 campaigns are hard-deleted.
// Campaigns with completed financial history are archived (content hidden, media purged)
// while all required ledger records in payments, payment_transactions, and campaign_payouts remain strictly intact.
app.post("/api/creator/campaigns/:id/delete", verifyLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;
  const { otp } = req.body;
  if (!otp) return res.status(400).json({ error: "Verification code is required." });

  try {
    const audit = await verifyCampaignDeletionEligibility(campaignId, user.id);
    if (!audit.eligible) {
      return res.status(audit.statusCode || 400).json({
        error: audit.error,
        blockReason: audit.blockReason,
      });
    }

    const campaign = audit.campaign;

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("phone")
      .eq("id", user.id)
      .maybeSingle();

    const cleanPhone = (profile?.phone || user.phone || "").trim().replace(/\s+/g, "");

    // Verify OTP
    const { data: liveRows, error: otpErr } = await supabaseAdmin
      .from("whatsapp_otps")
      .select("*")
      .eq("phone", cleanPhone)
      .eq("verified", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpErr || !liveRows || liveRows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification code." });
    }

    const liveOtp = liveRows[0];
    const priorAttempts = Number(liveOtp.attempts || 0);
    if (otpAttemptsColumnAvailable && priorAttempts >= OTP_MAX_ATTEMPTS) {
      await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);
      return res.status(429).json({ error: "Too many incorrect attempts. Please request a new verification code." });
    }

    const codeMatches = otpCodeMatches(otp, liveOtp, "CAMPAIGN_DELETE");
    if (!codeMatches) {
      if (otpAttemptsColumnAvailable) {
        await supabaseAdmin.from("whatsapp_otps").update({ attempts: priorAttempts + 1 }).eq("id", liveOtp.id);
      }
      return res.status(400).json({ error: "Incorrect verification code." });
    }

    // Mark OTP verified
    await supabaseAdmin.from("whatsapp_otps").update({ verified: true }).eq("id", liveOtp.id);

    await logSecurityAudit("CAMPAIGN_DELETE_VERIFIED", user.id, { campaignId: campaign.id }, req);

    // Re-verify eligibility immediately prior to execution
    const recheck = await verifyCampaignDeletionEligibility(campaignId, user.id);
    if (!recheck.eligible) {
      return res.status(recheck.statusCode || 400).json({
        error: recheck.error,
        blockReason: recheck.blockReason,
      });
    }

    // Delete cover image from storage
    if (campaign.cover_image_url) {
      try {
        const marker = "/public/actor-photos/";
        const idx = campaign.cover_image_url.indexOf(marker);
        if (idx !== -1) {
          const filePath = decodeURIComponent(campaign.cover_image_url.substring(idx + marker.length));
          await supabaseAdmin.storage.from(BUCKET_ACTOR_PHOTOS).remove([filePath]);
        }
      } catch (storageErr) {
        console.warn("Could not remove campaign cover file:", storageErr.message);
      }
    }

    if (recheck.hasFinancialHistory) {
      // PRESERVE REQUIRED FINANCIAL AUDIT RECORDS:
      // Do not destroy payments, payment_transactions, or campaign_payouts rows.
      // Remove/hide creator campaign content from normal campaign history while keeping DB references intact.
      const { error: updErr } = await supabaseAdmin
        .from("campaigns")
        .update({
          review_note: "DELETED_BY_CREATOR",
          cover_image_url: null,
          description: "[Campaign deleted by creator]",
          long_description: null,
        })
        .eq("id", campaign.id)
        .eq("creator_id", user.id);

      if (updErr) {
        console.error("Error archiving deleted campaign row:", updErr);
        return res.status(500).json({ error: "Failed to delete campaign: " + updErr.message });
      }
    } else {
      // Clean campaign with no financial history: safe to hard-delete row
      const { error: delErr } = await supabaseAdmin
        .from("campaigns")
        .delete()
        .eq("id", campaign.id)
        .eq("creator_id", user.id);

      if (delErr) {
        console.error("Error deleting campaign row:", delErr);
        return res.status(500).json({ error: "Failed to delete campaign: " + delErr.message });
      }
    }

    await logSecurityAudit("CAMPAIGN_DELETED", user.id, {
      campaignId: campaign.id,
      title: campaign.title,
      hadFinancialHistory: recheck.hasFinancialHistory,
    }, req);

    return res.json({
      success: true,
      message: `Campaign "${campaign.title}" has been deleted.`,
    });
  } catch (err) {
    console.error("Error deleting campaign:", err);
    return res.status(500).json({ error: "Failed to delete campaign." });
  }
});

// Endpoint: Initialize subscriber's storage folders on both buckets
// Called right after subscription payment is confirmed.
// Uploads a tiny .keep file under {userId}/ in each bucket so the folder
// is pre-created — no delay on the subscriber's first real upload.
app.post("/api/storage/init-user", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const accessToken = authHeader.split(" ")[1];

  try {
    // Verify token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(accessToken);
    if (userError || !user) {
      return res.status(401).json({ error: "Invalid or expired session token." });
    }

    const userId = user.id;
    console.log(`Initializing storage folders for subscriber: ${userId}`);

    // A tiny placeholder buffer (1 byte) — marks the folder as "ready"
    const placeholder = Buffer.from(".");

    // Pre-create all three subfolders in actor-photos bucket:
    //   {userId}/profile/.keep
    //   {userId}/title-card/.keep
    //   {userId}/portfolio/.keep
    const subfolders = ["profile", "title-card", "portfolio"];
    const results = await Promise.allSettled(
      subfolders.map(async (subfolder) => {
        const keepPath = `${userId}/${subfolder}/.keep`;
        const { error } = await supabaseAdmin.storage
          .from("actor-photos")
          .upload(keepPath, placeholder, { upsert: true, contentType: "text/plain" });
        if (error) {
          console.error(`Error initializing actor-photos/${keepPath}:`, error.message);
        } else {
          console.log(`actor-photos/${keepPath} initialized`);
        }
      })
    );

    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length > 0) {
      console.warn(`${failed.length} subfolder(s) failed to initialize.`);
    }

    return res.json({
      success: true,
      message: "Storage folders initialized for subscriber.",
    });

  } catch (err) {
    console.error("Unexpected error in init-user storage:", err);
    return res.status(500).json({ error: "An unexpected error occurred." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// REMOVED: POST /api/payments/record
//
// This endpoint accepted no credentials, involved no payment gateway, inserted a
// payments row with status "success", and added a caller-supplied amount to
// campaigns.raised_amount for any campaign id. Anyone could inflate any campaign
// with a single request. It was legacy from the pre-gateway "simulated" era and
// nothing in the frontend called it. Donations are now credited only by the
// signature-verified Stripe webhook.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// DIAGNOSTIC HEALTH CHECK (safe to remove after debugging)
// Visit: GET https://25-k-project.vercel.app/api/health
// ─────────────────────────────────────────────────────────────────────────────
app.get("/api/health", async (req, res) => {
  const envCheck = {
    SUPABASE_URL:              !!process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    SERVER_SECRET:             !!process.env.SERVER_SECRET,
    STRIPE_SECRET_KEY:         !!process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes("REPLACE"),
    STRIPE_WEBHOOK_SECRET:          getWebhookSecrets().length > 0,
    STRIPE_PLATFORM_WEBHOOK_SECRET: !!process.env.STRIPE_PLATFORM_WEBHOOK_SECRET,
    STRIPE_CONNECT_WEBHOOK_SECRET:  !!process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
  };

  // Verify Supabase connectivity without disclosing any row identifiers.
  let dbCheck = { ok: false, error: null };
  try {
    const { error } = await supabaseAdmin
      .from("campaigns")
      .select("id", { head: true, count: "exact" });
    dbCheck = error ? { ok: false, error: "query failed" } : { ok: true, error: null };
  } catch {
    dbCheck = { ok: false, error: "query failed" };
  }

  // Fingerprint, never the value. A truncated SHA-256 is one-way, so this is
  // safe to expose, and it is the only way to tell from outside whether the key
  // deployed here is the same one that works locally — a mismatch is invisible
  // otherwise, because a wrong key still reads fine and only fails on write.
  const fingerprint = (value) => {
    if (!value) return null;
    return {
      kind: value.startsWith("sb_secret") ? "sb_secret"
          : value.startsWith("sb_publishable") ? "sb_publishable  *** PUBLISHABLE KEY - CANNOT WRITE ***"
          : value.startsWith("eyJ") ? "legacy_jwt"
          : "unknown",
      length: value.length,
      sha256_12: crypto.createHash("sha256").update(value).digest("hex").slice(0, 12),
    };
  };

  // Prove the service role can actually WRITE, not just read — the check used to
  // be a SELECT only, which a key lacking write access passes happily.
  //
  // Opt-in via ?write=1. Monitors poll this endpoint, and inserting a row on
  // every call would churn the audit table for no benefit.
  let writeCheck = { skipped: true };
  if (req.query.write === "1") {
   writeCheck = { ok: false, error: null };
   try {
    const probeId = `health_probe_${Date.now()}`;
    const { data, error } = await supabaseAdmin
      .from("payment_webhooks")
      .insert({ gateway: "healthcheck", event_type: "health.probe", payload: {}, processed: true, event_id: probeId })
      .select("id")
      .maybeSingle();
    if (error) {
      writeCheck = { ok: false, error: error.message.slice(0, 120) };
    } else {
      writeCheck = { ok: true, error: null };
      await supabaseAdmin.from("payment_webhooks").delete().eq("id", data.id);
    }
   } catch (err) {
     writeCheck = { ok: false, error: String(err.message).slice(0, 120) };
   }
  }

  const stripeFingerprint = (value) => {
    if (!value) return null;
    return {
      kind: value.startsWith("sk_live") ? "live_secret"
          : value.startsWith("sk_test") ? "test_secret"
          : value.startsWith("rk_live") ? "live_restricted"
          : value.startsWith("rk_test") ? "test_restricted"
          : "unknown",
      prefix: value.slice(0, 8),
      length: value.length,
      sha256_12: crypto.createHash("sha256").update(value.trim()).digest("hex").slice(0, 12),
    };
  };

  let stripeCheck = { skipped: true };
  if (req.query.stripe === "1") {
    stripeCheck = { ok: false, error: null };
    if (!stripe) {
      stripeCheck = { ok: false, error: "Stripe not initialized" };
    } else {
      try {
        const platformAccount = await stripe.accounts.retrieve();
        stripeCheck = {
          ok: true,
          platform_account_id: platformAccount.id,
          country: platformAccount.country,
          charges_enabled: platformAccount.charges_enabled,
          payouts_enabled: platformAccount.payouts_enabled,
          details_submitted: platformAccount.details_submitted,
          default_currency: platformAccount.default_currency,
        };
      } catch (sErr) {
        stripeCheck = {
          ok: false,
          error_type: sErr.type,
          error_code: sErr.code,
          status_code: sErr.statusCode,
          request_id: sErr.requestId,
          message: String(sErr.message).slice(0, 160),
        };
      }
    }
  }

  return res.status(200).json({
    status: "backend running",
    stripe_initialized: !!stripe,
    stripe_key: stripeFingerprint(process.env.STRIPE_SECRET_KEY),
    stripe_probe: stripeCheck,
    env: envCheck,
    database: dbCheck,
    database_write: writeCheck,
    service_role_key: fingerprint(process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
});


// ─────────────────────────────────────────────────────────────────────────────
// STRIPE PAYMENT ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

// ── Endpoint 1: Create Stripe Checkout Session for Campaign Backing ───────────
app.post("/api/payments/stripe/create-checkout-session", checkoutLimiter, async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured. Add Stripe credentials." });
  }

  // Opportunistic housekeeping — settles transactions stranded by an abandoned
  // checkout or a missed webhook. Throttled and non-blocking.
  maybeReapInBackground();

  try {
    const {
      campaignId,
      amount,
      currency: requestedCurrency,
      donorName,
      donorEmail,
      donorCountry,
      donorState,
      donorCity,
      anonymous = false,
      supporterMessage = "",
      origin: clientOrigin,
    } = req.body;

    // ── Enforce USD-Only Application Currency ──
    // The entire Arishu application operates strictly in USD.
    // Any client-supplied currency or forged accounting parameters are ignored.
    const currency = "USD";
    const limits = CURRENCY_LIMITS.USD;

    // ── Validation ──
    if (!campaignId) return res.status(400).json({ error: "campaignId is required." });
    if (!donorName || !donorName.trim()) {
      return res.status(400).json({ error: "donorName is required." });
    }

    const parsedAmount = Number(amount);
    if (!amount || !Number.isFinite(parsedAmount)) {
      return res.status(400).json({ error: "A valid contribution amount is required." });
    }
    if (parsedAmount < limits.min) {
      return res.status(400).json({ error: `The minimum contribution is $${limits.min} USD.` });
    }
    if (parsedAmount > limits.max) {
      return res.status(400).json({
        error: `The maximum contribution per transaction is $${limits.max.toLocaleString()} USD.`,
      });
    }

    // Work in smallest currency subunit (cents integer)
    const amountInSubunits = Math.round(parsedAmount * 100);
    const numericAmount = amountInSubunits / 100;

    // ── Validate campaign exists and is accepting donations ──
    const { data: campaign, error: campaignErr } = await supabaseAdmin
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .maybeSingle();

    if (campaignErr) {
      console.error("Campaign query error:", campaignErr);
      return res.status(500).json({ error: "Could not look up that campaign. Please try again." });
    }
    if (!campaign) {
      return res.status(404).json({ error: "Campaign not found. Check the campaign ID." });
    }
    // Allowlist rather than a single "Closed" check — a Completed campaign should
    // not keep taking money either.
    if (!FUNDABLE_STATUSES.has(campaign.status)) {
      return res.status(400).json({
        error: `This campaign is not currently accepting contributions (status: ${campaign.status}).`,
      });
    }
    if (campaign.deadline && new Date(campaign.deadline) < new Date()) {
      return res.status(400).json({ error: "This campaign has ended." });
    }

    // ── Get donor_id from JWT (optional — guest donations allowed) ──
    let donorId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      if (user) donorId = user.id;
    }

    // ── Accumulated commission model ──
    // In the accumulated commission model, 100% of the contributor's payment
    // funds the campaign gross total. The 1% platform commission is computed
    // and deducted upon accumulated creator withdrawal, not per contribution.
    const platformFee = 0;
    const amountToCreator = numericAmount;

    // ── Generate receipt reference ──
    const receipt = `ARISHU-${campaignId.slice(0, 8).toUpperCase()}-${Date.now()}`;

    // ── Authoritative Backend USD Accounting (USD ONLY) ──
    // Amount, currency, accounting amount, and accounting currency are strictly USD ($).
    // No application-level currency conversion is performed.
    const accountingAmount = numericAmount;
    const accountingCurrency = "USD";
    const exchangeRate = 1.0;

    // ── Insert pending transaction as source of truth ──
    const { data: txn, error: insertErr } = await supabaseAdmin
      .from("payment_transactions")
      .insert({
        campaign_id:         campaignId,
        creator_id:          campaign.creator_id,
        donor_id:            donorId,
        donor_name:          anonymous ? "Anonymous" : donorName.trim(),
        donor_email:         donorEmail?.trim() || null,
        donor_country:       donorCountry?.trim() || null,
        donor_state:         donorState?.trim() || null,
        donor_city:          donorCity?.trim() || null,
        anonymous,
        supporter_message:   supporterMessage?.trim() || null,
        amount:              numericAmount,
        platform_fee:        platformFee,
        amount_to_creator:   amountToCreator,
        currency:            "USD",
        accounting_amount:   accountingAmount,
        accounting_currency: "USD",
        exchange_rate:       1.0,
        payment_gateway:     "stripe",
        receipt,
        status:              "pending",
        verification_status: "unverified",
        webhook_verified:    false,
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Failed to insert pending transaction:", insertErr.message || insertErr, insertErr.code, insertErr.details);
      return res.status(500).json({ error: "Failed to create payment record." });
    }

    // Origin URL for success/cancel redirection
    const origin = resolveSafeOrigin(req, clientOrigin);

    // ── Create Stripe Checkout Session (USD ONLY) ──
    const session = await stripe.checkout.sessions.create({
      managed_payments: { enabled: false },
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `Support Campaign: ${campaign.title}`,
              description: `Donation to "${campaign.title}" on Arishu Creators Hub`,
            },
            unit_amount: amountInSubunits, // cents integer
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      customer_email: donorEmail?.trim() || undefined,
      client_reference_id: txn.id,
      metadata: {
        type: "donation",
        transactionId: txn.id,
        campaignId: campaign.id,
        creatorId: campaign.creator_id || "",
        donorName: anonymous ? "Anonymous" : donorName.trim(),
        donorEmail: donorEmail?.trim() || "",
        donorCountry: donorCountry || "",
        donorState: donorState || "",
        donorCity: donorCity || "",
        anonymous: anonymous ? "true" : "false",
        supporterMessage: supporterMessage || "",
        amount: String(numericAmount),
        currency: "USD",
        accountingAmount: String(accountingAmount),
        accountingCurrency: "USD",
        exchangeRate: "1.0",
        receipt,
      },
      success_url: `${origin}/campaigns/${campaignId}/fund?session_id={CHECKOUT_SESSION_ID}&status=success`,
      cancel_url: `${origin}/campaigns/${campaignId}/fund?status=cancelled`,
    });

    // Update pending transaction with session ID
    await supabaseAdmin
      .from("payment_transactions")
      .update({ gateway_order_id: session.id })
      .eq("id", txn.id);

    console.log(`Stripe session created: ${session.id} | txn: ${txn.id} | USD charged: $${numericAmount} | USD accounting: $${accountingAmount}`);

    return res.status(200).json({
      success:            true,
      sessionId:          session.id,
      url:                session.url,
      receipt,
      transactionId:      txn.id,
      amount:             numericAmount,
      currency:           "USD",
      accountingAmount,
      accountingCurrency,
      exchangeRate,
      amountToCreator,
      platformFee,
    });

  } catch (err) {
    console.error("Error in create-checkout-session:", err);
    const diagnosticMessage = err?.raw?.message || err?.message || "Could not start the payment session. Please try again.";
    const requestId = err?.requestId || err?.raw?.requestId || null;
    return res.status(500).json({
      error: diagnosticMessage,
      code: err?.code || err?.raw?.code || "CHECKOUT_SESSION_FAILED",
      requestId,
    });
  }
});


// ── Endpoint 2: Create Stripe Checkout Session for Membership Subscription ────
app.post("/api/payments/stripe/create-membership-session", checkoutLimiter, async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured. Add Stripe credentials." });
  }

  try {
    const {
      tier = "Premium Monthly",
      currency: requestedCurrency,
      name,
      returnTo = "/creator/portfolio",
      origin: clientOrigin,
    } = req.body;

    // ── Identify the subscriber from their session ──
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "You must be signed in to start a membership." });
    }
    const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(authHeader.split(" ")[1]);
    if (userErr || !user) {
      return res.status(401).json({ error: "Your session has expired. Please sign in again." });
    }
    const userId = user.id;
    const userEmail = user.email;

    // ── USD Server-side tier pricing ──
    const currency = "USD";
    const selectedTier = MEMBERSHIP_TIERS[tier] ? tier : DEFAULT_MEMBERSHIP_TIER;
    const tierPlan = MEMBERSHIP_TIERS[selectedTier];
    const amountInSubunits = Math.round(tierPlan.amount * 100);
    const numericAmount = amountInSubunits / 100;

    // Only allow relative in-app return paths, so this cannot be used as an open redirect.
    const safeReturnTo = typeof returnTo === "string" && /^\/[A-Za-z0-9\-._~/?#[\]@!$&'()*+,;=%]*$/.test(returnTo)
      ? returnTo
      : "/creator/portfolio";

    const origin = resolveSafeOrigin(req, clientOrigin);

    const session = await stripe.checkout.sessions.create({
      managed_payments: { enabled: false },
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `Arishu Membership: ${selectedTier}`,
              description: `Recurring ${tierPlan.interval}ly subscription to ${selectedTier} on Arishu Creators Hub`,
            },
            unit_amount: amountInSubunits,
            // Makes this a subscription price rather than a one-off charge.
            recurring: { interval: tierPlan.interval },
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      customer_email: userEmail || undefined,
      client_reference_id: userId,
      subscription_data: {
        metadata: {
          type: "membership",
          userId: userId,
          tier: selectedTier,
          currency: currency.toUpperCase(),
        },
      },
      metadata: {
        type: "membership",
        userId: userId,
        tier: selectedTier,
        currency: currency.toUpperCase(),
        returnTo: safeReturnTo,
        name: name || "",
        amount: String(numericAmount),
        interval: tierPlan.interval,
      },
      success_url: `${origin}/checkout?session_id={CHECKOUT_SESSION_ID}&status=success&tier=${encodeURIComponent(selectedTier)}&currency=${encodeURIComponent(currency)}&returnTo=${encodeURIComponent(safeReturnTo)}`,
      cancel_url: `${origin}/checkout?status=cancelled&tier=${encodeURIComponent(selectedTier)}&currency=${encodeURIComponent(currency)}&returnTo=${encodeURIComponent(safeReturnTo)}`,
    });

    console.log(`Stripe membership session created: ${session.id} | user: ${userId} | tier: ${selectedTier} | currency: ${currency}`);

    return res.status(200).json({
      success:   true,
      sessionId: session.id,
      url:       session.url,
    });

  } catch (err) {
    console.error("Error in create-membership-session:", err);
    return res.status(500).json({ error: "Could not start the membership session. Please try again." });
  }
});


// ── Stripe Connect Creator Account Storage Helpers ───────────────────────────
async function getCreatorStripeAccountId(userId) {
  if (!userId) return null;
  // 1. Try querying profiles
  try {
    const { data: prof, error } = await supabaseAdmin
      .from("profiles")
      .select("stripe_account_id")
      .eq("id", userId)
      .maybeSingle();
    if (!error && prof?.stripe_account_id) return prof.stripe_account_id;
  } catch (_) {}

  // 2. Fallback to actor_payout_details
  try {
    const { data: bankRow } = await supabaseAdmin
      .from("actor_payout_details")
      .select("account_number")
      .eq("profile_id", userId)
      .eq("bank_name", "Stripe Connect")
      .maybeSingle();
    if (bankRow?.account_number && bankRow.account_number.startsWith("acct_")) {
      return bankRow.account_number;
    }
  } catch (_) {}

  return null;
}

async function saveCreatorStripeAccountId(userId, stripeAccountId, onboardingStatus = "pending") {
  if (!userId || !stripeAccountId) return;
  // 1. Try updating profiles
  try {
    await supabaseAdmin
      .from("profiles")
      .update({
        stripe_account_id: stripeAccountId,
        stripe_onboarding_status: onboardingStatus,
        stripe_account_updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
  } catch (_) {}

  // 2. Dual-save to actor_payout_details for resilience
  try {
    const { data: existing } = await supabaseAdmin
      .from("actor_payout_details")
      .select("id")
      .eq("profile_id", userId)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from("actor_payout_details")
        .update({
          bank_name: "Stripe Connect",
          account_number: stripeAccountId,
        })
        .eq("profile_id", userId);
    } else {
      await supabaseAdmin
        .from("actor_payout_details")
        .insert({
          profile_id: userId,
          bank_name: "Stripe Connect",
          account_number: stripeAccountId,
          account_holder_name: "Stripe Creator",
        });
    }
  } catch (_) {}
}

async function getUserIdByStripeAccountId(stripeAccountId) {
  // Strictly delegate to single-profile verification; no fallback to actor_payout_details
  return getExactlyOneCreatorByStripeAccountId(stripeAccountId);
}

/**
 * Invariant: Strictly verifies that a Stripe connected account ID maps to exactly ONE creator profile.
 * Only accepts an exact, unambiguous match in profiles.stripe_account_id.
 * Unmapped (0) or ambiguous (>1) accounts are strictly rejected.
 */
async function getExactlyOneCreatorByStripeAccountId(stripeAccountId, client = supabaseAdmin) {
  if (!stripeAccountId || typeof stripeAccountId !== "string" || !stripeAccountId.startsWith("acct_")) {
    return null;
  }

  let matchingProfiles;
  let error;
  try {
    const res = await (client || supabaseAdmin)
      .from("profiles")
      .select("id, email, stripe_account_id")
      .eq("stripe_account_id", stripeAccountId);
    matchingProfiles = res?.data;
    error = res?.error;
  } catch (err) {
    console.error(`[Stripe Connect] Exception looking up creator for account ${stripeAccountId}:`, err?.message || err);
    throw new Error(`Database exception looking up creator for account ${stripeAccountId}: ${err?.message || err}`);
  }

  if (error) {
    console.error(`[Stripe Connect] Database error looking up creator for account ${stripeAccountId}:`, error.message);
    throw new Error(`Database error looking up creator for account ${stripeAccountId}: ${error.message}`);
  }

  if (!matchingProfiles || matchingProfiles.length === 0) {
    console.warn(`[Stripe Connect Security] Unmapped connected account ${stripeAccountId}: No profile found in profiles.stripe_account_id. Aborting.`);
    return null;
  }

  if (matchingProfiles.length > 1) {
    console.error(`[Stripe Connect Security ALERT] Ambiguous account mapping! Account ${stripeAccountId} maps to ${matchingProfiles.length} profiles. Aborting to prevent cross-creator pollution.`);
    return null;
  }

  return matchingProfiles[0].id;
}

/**
 * Helper to create a Stripe Standard connected account.
 * Supports standard Accounts API and falls back to Accounts v2 if enforced by Stripe.
 */
async function createStandardConnectedAccount(user, profile) {
  try {
    const account = await stripe.accounts.create({
      type: "standard",
      email: user.email || profile?.email || undefined,
      metadata: {
        userId: user.id,
        platform: "Arishu Films",
        role: profile?.role || "creator",
      },
    });
    return account;
  } catch (stripeErr) {
    if (
      stripe.v2?.core?.accounts &&
      (stripeErr.message?.includes("Accounts v1") ||
        stripeErr.message?.includes("/v2/core/accounts") ||
        stripeErr.message?.includes("accounts-v2"))
    ) {
      console.log("[Stripe Connect] Creating Standard account via Accounts v2 API...");
      const v2Account = await stripe.v2.core.accounts.create({
        contact_email: user.email || profile?.email || undefined,
        display_name: profile?.full_name || "Arishu Films Creator",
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
              card_payments: {
                requested: true,
              },
            },
          },
          recipient: {
            capabilities: {
              stripe_balance: {
                stripe_transfers: {
                  requested: true,
                },
              },
            },
          },
        },
        metadata: {
          userId: user.id,
          platform: "Arishu Films",
          role: profile?.role || "creator",
        },
      });
      return v2Account;
    }
    throw stripeErr;
  }
}

// ── Endpoint 2b: Create Stripe Connect Standard Onboarding Session ───────────
app.post("/api/stripe/connect/onboard", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured. Add Stripe credentials." });
  }

  try {
    const { origin: clientOrigin } = req.body || {};
    const origin = resolveSafeOrigin(req, clientOrigin);

    // 1. Fetch creator profile
    let profile = null;
    try {
      const { data, error } = await supabaseAdmin
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("id", user.id)
        .maybeSingle();
      if (!error) profile = data;
    } catch (_) {}

    let stripeAccountId = await getCreatorStripeAccountId(user.id);
    let account = null;

    // 2. Check existing account: verify it is accessible under the active Stripe credentials
    if (stripeAccountId) {
      try {
        account = await stripe.accounts.retrieve(stripeAccountId);
      } catch (retrieveErr) {
        console.warn(
          `[Stripe Connect] Existing account ${stripeAccountId} for creator ${user.id} cannot be accessed with current Stripe credentials (${retrieveErr.message}). Re-creating connected account.`
        );
        stripeAccountId = null;
        account = null;
      }
    }

    // 3. If no valid accessible Stripe account exists, create a fresh Standard connected account
    if (!stripeAccountId) {
      try {
        account = await createStandardConnectedAccount(user, profile);
        stripeAccountId = account.id;
      } catch (createErr) {
        console.error(`[Stripe Connect] Account creation error: ${createErr.message}`);
        if (createErr.message && createErr.message.includes("signed up for Connect")) {
          return res.status(400).json({
            error: "Stripe Connect is not yet activated on the platform Stripe account. The platform owner must activate Connect at https://dashboard.stripe.com/connect.",
            connectSetupRequired: true,
          });
        }
        return res.status(500).json({ error: "Could not initialise your Stripe account. Please try again." });
      }

      // Persist to profiles and fallback store
      await saveCreatorStripeAccountId(user.id, stripeAccountId, "pending");
      console.log(`[Stripe Connect] Created & saved Standard account ${stripeAccountId} for creator ${user.id}`);
    }

    // 4. Create Stripe-hosted AccountLink for onboarding
    let accountLink;
    try {
      accountLink = await stripe.accountLinks.create({
        account: stripeAccountId,
        refresh_url: `${origin}/creator?stripe_connect=refresh`,
        return_url: `${origin}/creator?stripe_connect=return`,
        type: "account_onboarding",
      });
    } catch (linkErr) {
      // If AccountLink fails because the existing account was deleted or revoked in Stripe
      if (
        linkErr.message?.includes("does not have access") ||
        linkErr.message?.includes("No such account")
      ) {
        console.warn(
          `[Stripe Connect] Account ${stripeAccountId} rejected for link creation (${linkErr.message}). Re-creating account...`
        );
        account = await createStandardConnectedAccount(user, profile);
        stripeAccountId = account.id;
        await saveCreatorStripeAccountId(user.id, stripeAccountId, "pending");
        accountLink = await stripe.accountLinks.create({
          account: stripeAccountId,
          refresh_url: `${origin}/creator?stripe_connect=refresh`,
          return_url: `${origin}/creator?stripe_connect=return`,
          type: "account_onboarding",
        });
      } else {
        throw linkErr;
      }
    }

    return res.status(200).json({
      success: true,
      url: accountLink.url,
      stripeAccountId,
    });
  } catch (err) {
    console.error(`[Stripe Connect Onboard Error] ${err.type || "Error"}: ${err.message} (code: ${err.code || "none"})`);
    if (err.message && err.message.includes("signed up for Connect")) {
      return res.status(400).json({
        error: "Stripe Connect is not yet activated on the platform Stripe account. The platform owner must activate Connect at https://dashboard.stripe.com/connect.",
        connectSetupRequired: true,
      });
    }
    return res.status(500).json({ error: "Could not start Stripe onboarding. Please try again." });
  }
});

// ── Stripe Connect Account Status Classification Helper ─────────────────────
/**
 * Authoritative classification of a Stripe Connect connected account status.
 * Strictly derives status from actual Stripe account capabilities and requirements.
 * Never overrides, fabricates, or bypasses Stripe capability values in test or production.
 *
 * Invariants:
 * - chargesEnabled: Boolean(account.charges_enabled)
 * - payoutsEnabled: Boolean(account.payouts_enabled)
 * - detailsSubmitted: Boolean(account.details_submitted)
 * - connected: true ONLY when payoutsEnabled && chargesEnabled && detailsSubmitted
 */
function calculateConnectAccountStatus(account) {
  if (!account || !account.id) {
    return {
      connected: false,
      onboardingStatus: "not_connected",
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsSubmitted: false,
      requirementsDue: [],
      eventuallyDue: [],
      pastDue: [],
      pendingVerification: [],
      disabledReason: null,
    };
  }

  // Preserve Stripe's actual capability truth without overrides
  const detailsSubmitted = Boolean(account.details_submitted);
  const chargesEnabled = Boolean(account.charges_enabled);
  const payoutsEnabled = Boolean(account.payouts_enabled);
  const requirementsDue = account.requirements?.currently_due || [];
  const eventuallyDue = account.requirements?.eventually_due || [];
  const pastDue = account.requirements?.past_due || [];
  const pendingVerification = account.requirements?.pending_verification || [];
  const disabledReason = account.requirements?.disabled_reason || null;

  let onboardingStatus = "pending";

  if (disabledReason) {
    onboardingStatus = "restricted";
  } else if (payoutsEnabled && chargesEnabled && detailsSubmitted) {
    onboardingStatus = "connected";
  } else if (pastDue.length > 0) {
    onboardingStatus = "action_required";
  } else if (detailsSubmitted) {
    if (requirementsDue.length > 0) {
      onboardingStatus = "action_required";
    } else if (pendingVerification.length > 0) {
      onboardingStatus = "pending";
    } else {
      // Details submitted, awaiting Stripe capability activation
      onboardingStatus = "pending";
    }
  } else if (requirementsDue.length > 0) {
    onboardingStatus = "action_required";
  } else {
    onboardingStatus = "pending";
  }

  return {
    connected: onboardingStatus === "connected",
    onboardingStatus,
    chargesEnabled,
    payoutsEnabled,
    detailsSubmitted,
    requirementsDue,
    eventuallyDue,
    pastDue,
    pendingVerification,
    disabledReason,
  };
}

/**
 * Extracts non-sensitive connected account details for the creator/admin dashboard.
 * Never exposes full bank numbers, tax IDs, or personal identification documents.
 */
async function buildSafeConnectedAccountDetails(account) {
  if (!account || !account.id) return null;

  let displayName = null;
  if (account.business_profile?.name) {
    displayName = account.business_profile.name;
  } else if (account.individual?.first_name || account.individual?.last_name) {
    displayName = [account.individual?.first_name, account.individual?.last_name].filter(Boolean).join(" ");
  } else if (account.settings?.dashboard?.display_name) {
    displayName = account.settings.dashboard.display_name;
  } else if (account.company?.name) {
    displayName = account.company.name;
  }

  // Safe balance retrieval if accessible
  let balances = {
    available: null,
    pending: null,
    currency: (account.default_currency || "usd").toUpperCase(),
    accessible: false,
  };

  try {
    if (stripe && (account.charges_enabled || account.payouts_enabled)) {
      const stripeBal = await stripe.balance.retrieve({ stripeAccount: account.id });
      const avail = (stripeBal.available || []).reduce((sum, b) => sum + (b.amount / 100), 0);
      const pend = (stripeBal.pending || []).reduce((sum, b) => sum + (b.amount / 100), 0);
      balances = {
        available: avail,
        pending: pend,
        currency: (stripeBal.available?.[0]?.currency || account.default_currency || "usd").toUpperCase(),
        accessible: true,
      };
    }
  } catch (balErr) {
    balances.accessible = false;
  }

  const payoutSchedule = account.settings?.payouts?.schedule
    ? {
        interval: account.settings.payouts.schedule.interval || "daily",
        delayDays: account.settings.payouts.schedule.delay_days || 0,
      }
    : null;

  return {
    id: account.id,
    type: account.type || "standard",
    email: account.email || account.individual?.email || null,
    displayName: displayName || "Creator Account",
    country: account.country || null,
    defaultCurrency: (account.default_currency || "usd").toUpperCase(),
    businessType: account.business_type || null,
    chargesEnabled: Boolean(account.charges_enabled),
    payoutsEnabled: Boolean(account.payouts_enabled),
    detailsSubmitted: Boolean(account.details_submitted),
    requirements: {
      currentlyDue: account.requirements?.currently_due || [],
      eventuallyDue: account.requirements?.eventually_due || [],
      pastDue: account.requirements?.past_due || [],
      pendingVerification: account.requirements?.pending_verification || [],
    },
    disabledReason: account.requirements?.disabled_reason || null,
    capabilities: account.capabilities || {},
    payoutSchedule,
    balances,
  };
}

// ── Endpoint 2c: Retrieve Stripe Connect Status ──────────────────────────────
app.get("/api/stripe/connect/status", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  try {
    const stripeAccountId = await getCreatorStripeAccountId(user.id);

    if (!stripeAccountId) {
      return res.status(200).json({
        success: true,
        connected: false,
        onboardingStatus: "not_connected",
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
        requirementsDue: [],
        accountDetails: null,
      });
    }

    // Retrieve live status from Stripe API
    let account;
    try {
      account = await stripe.accounts.retrieve(stripeAccountId);
    } catch (retrieveErr) {
      console.warn(`Could not retrieve Stripe account ${stripeAccountId}:`, retrieveErr.message);
      const isNotFound =
        retrieveErr.message?.includes("does not have access") ||
        retrieveErr.message?.includes("No such account");
      return res.status(200).json({
        success: true,
        connected: false,
        onboardingStatus: isNotFound ? "not_connected" : "pending",
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
        requirementsDue: [],
        accountDetails: null,
        warning: retrieveErr.message,
      });
    }

    const statusResult = calculateConnectAccountStatus(account);

    const {
      onboardingStatus,
      chargesEnabled,
      payoutsEnabled,
      detailsSubmitted,
      requirementsDue,
    } = statusResult;

    // Synchronously sync to Supabase profiles to guarantee consistency
    try {
      await supabaseAdmin
        .from("profiles")
        .update({
          stripe_onboarding_status: onboardingStatus,
          stripe_charges_enabled: chargesEnabled,
          stripe_payouts_enabled: payoutsEnabled,
          stripe_details_submitted: detailsSubmitted,
          stripe_requirements_due: requirementsDue,
          stripe_account_updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
    } catch (syncErr) {
      console.warn("[Connect Status] Sync to profiles error:", syncErr?.message);
    }

    const accountDetails = await buildSafeConnectedAccountDetails(account);

    // Strictly informational status retrieval: ZERO money movement
    return res.status(200).json({
      success: true,
      connected: onboardingStatus === "connected",
      onboardingStatus,
      chargesEnabled,
      payoutsEnabled,
      detailsSubmitted,
      requirementsDue,
      stripeAccountId,
      accountDetails,
    });
  } catch (err) {
    console.error("Error in /api/stripe/connect/status:", err);
    return res.status(500).json({ error: "Could not retrieve your Stripe account status." });
  }
});

// ── Endpoint 2d: Programmatic Force-Sync Stripe Connect Status ────────────────
app.post("/api/stripe/connect/sync", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  try {
    // Strictly retrieve the authenticated creator's stored connected account ID.
    // Client cannot supply an arbitrary account ID to modify another creator's profile.
    const stripeAccountId = await getCreatorStripeAccountId(user.id);

    if (!stripeAccountId) {
      return res.status(200).json({
        success: true,
        connected: false,
        onboardingStatus: "not_connected",
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
        requirementsDue: [],
        accountDetails: null,
      });
    }

    const account = await stripe.accounts.retrieve(stripeAccountId);

    // Ownership guard: if account has metadata.userId, verify it matches authenticated user
    if (account.metadata?.userId && account.metadata.userId !== user.id) {
      console.warn(`[Connect Sync Security] User ${user.id} attempted to sync account ${stripeAccountId} belonging to ${account.metadata.userId}`);
      return res.status(403).json({ error: "Unauthorized access to this connected account." });
    }

    const statusResult = calculateConnectAccountStatus(account);

    await supabaseAdmin
      .from("profiles")
      .update({
        stripe_onboarding_status: statusResult.onboardingStatus,
        stripe_charges_enabled: statusResult.chargesEnabled,
        stripe_payouts_enabled: statusResult.payoutsEnabled,
        stripe_details_submitted: statusResult.detailsSubmitted,
        stripe_requirements_due: statusResult.requirementsDue,
        stripe_account_updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    const accountDetails = await buildSafeConnectedAccountDetails(account);

    // Pure status synchronization: ZERO money movement or settlement triggering
    return res.status(200).json({
      success: true,
      ...statusResult,
      stripeAccountId,
      accountDetails,
    });
  } catch (err) {
    console.error("Error in /api/stripe/connect/sync:", err);
    return res.status(500).json({ error: "Could not sync Stripe account status." });
  }
});

// ── Admin Endpoint: Retrieve Connected Account Details for a Creator ─────────
app.get("/api/admin/creators/:id/stripe-connect", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  const creatorId = req.params.id;
  try {
    const stripeAccountId = await getCreatorStripeAccountId(creatorId);
    if (!stripeAccountId) {
      return res.status(200).json({
        success: true,
        connected: false,
        onboardingStatus: "not_connected",
        accountDetails: null,
      });
    }

    const account = await stripe.accounts.retrieve(stripeAccountId);
    const statusResult = calculateConnectAccountStatus(account);
    const accountDetails = await buildSafeConnectedAccountDetails(account);

    return res.status(200).json({
      success: true,
      ...statusResult,
      stripeAccountId,
      accountDetails,
    });
  } catch (err) {
    console.error(`Error in /api/admin/creators/${creatorId}/stripe-connect:`, err);
    return res.status(500).json({ error: "Could not retrieve creator Stripe account details." });
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// SHARED CREDITING HELPERS
//
// Every path that confirms money — the Stripe webhook and the browser return
// flow — goes through these, so a donation can only ever be credited once.
// ─────────────────────────────────────────────────────────────────────────────

// Claim a transaction for crediting.
//
// This is a compare-and-swap on one row: the UPDATE only matches while
// webhook_verified is still false, and Postgres locks the row for the duration
// of the statement. Exactly one concurrent caller can win, so it is safe for the
// webhook and the success-page redirect to race — the loser gets null and stops.
async function claimTransaction(txnId, paymentIntentId, customerEmail = null, stripeAudit = {}) {
  const updatePayload = {
    status:                     "captured",
    verification_status:        "verified",
    webhook_verified:           true,
    gateway_payment_id:         paymentIntentId,
    payment_method:             "card",
    updated_at:                 new Date().toISOString(),
    stripe_payment_intent_id:   stripeAudit.stripe_payment_intent_id || paymentIntentId,
    stripe_charge_id:           stripeAudit.stripe_charge_id || null,
    stripe_balance_transaction_id: stripeAudit.stripe_balance_transaction_id || null,
    stripe_exchange_rate:       stripeAudit.stripe_exchange_rate != null ? stripeAudit.stripe_exchange_rate : null,
    stripe_fee:                 stripeAudit.stripe_fee != null ? stripeAudit.stripe_fee : null,
    stripe_settlement_currency: stripeAudit.stripe_settlement_currency || null,
    stripe_settlement_amount:   stripeAudit.stripe_settlement_amount != null ? stripeAudit.stripe_settlement_amount : null,
  };
  if (customerEmail) {
    updatePayload.donor_email = customerEmail;
  }

  const { data, error } = await supabaseAdmin
    .from("payment_transactions")
    .update(updatePayload)
    .eq("id", txnId)
    .eq("webhook_verified", false)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(`Could not claim transaction ${txnId}: ${error.message}`);
  return data; // null => another path already credited this payment
}

// Move a campaign's running total. Prefers an atomic Postgres function so that
// simultaneous contributions cannot overwrite each other; falls back to a
// read-modify-write (with a loud warning) when that function is not installed.
async function applyCampaignFunding(campaignId, amountDelta, backerDelta) {
  if (!campaignId) return;

  const { error: rpcErr } = await supabaseAdmin.rpc("increment_campaign_funding", {
    p_campaign_id: campaignId,
    p_amount:      amountDelta,
    p_backers:     backerDelta,
  });
  if (!rpcErr) return;

  console.warn(
    `increment_campaign_funding RPC unavailable (${rpcErr.message}). ` +
    "Falling back to a non-atomic update — apply supabase/migrations to make " +
    "concurrent contributions safe."
  );

  const { data: campaign } = await supabaseAdmin
    .from("campaigns")
    .select("raised_amount, backers_count")
    .eq("id", campaignId)
    .maybeSingle();
  if (!campaign) return;

  // Integer paise arithmetic so repeated credits cannot drift.
  const raisedPaise = Math.round((Number(campaign.raised_amount) || 0) * 100);
  const deltaPaise  = Math.round(amountDelta * 100);

  const { error: updErr } = await supabaseAdmin
    .from("campaigns")
    .update({
      raised_amount: Math.max(0, raisedPaise + deltaPaise) / 100,
      backers_count: Math.max(0, (Number(campaign.backers_count) || 0) + backerDelta),
    })
    .eq("id", campaignId);

  if (updErr) throw new Error(`Could not update campaign funding: ${updErr.message}`);
}

// Mirror a claimed transaction into the payments ledger and move the campaign
// total. Only called after claimTransaction() has succeeded.
async function recordCreditedPayment(txn, paymentIntentId, sessionId, stripeAudit = {}) {
  const accountingAmount = Number(txn.accounting_amount != null ? txn.accounting_amount : txn.amount) || 0;
  const accountingCurrency = txn.accounting_currency || PLATFORM_ACCOUNTING_CURRENCY;
  const exchangeRate = Number(txn.exchange_rate) || 1.0;

  const { error } = await supabaseAdmin.from("payments").insert({
    campaign_id:                txn.campaign_id,
    creator_id:                 txn.creator_id,
    donor_id:                   txn.donor_id,
    donor_name:                 txn.donor_name,
    donor_email:                txn.donor_email,
    donor_country:              txn.donor_country,
    donor_state:                txn.donor_state,
    donor_city:                 txn.donor_city,
    amount:                     txn.amount,
    platform_fee:               txn.platform_fee,
    amount_to_creator:          txn.amount_to_creator,
    currency:                   txn.currency,
    accounting_amount:          accountingAmount,
    accounting_currency:        accountingCurrency,
    exchange_rate:              exchangeRate,
    payment_gateway:            "stripe",
    gateway_payment_id:         paymentIntentId,
    gateway_order_id:           sessionId,
    status:                     "success",
    anonymous:                  txn.anonymous,
    supporter_message:          txn.supporter_message,
    stripe_payment_intent_id:   stripeAudit.stripe_payment_intent_id || txn.stripe_payment_intent_id || paymentIntentId,
    stripe_charge_id:           stripeAudit.stripe_charge_id || txn.stripe_charge_id || null,
    stripe_balance_transaction_id: stripeAudit.stripe_balance_transaction_id || txn.stripe_balance_transaction_id || null,
    stripe_exchange_rate:       stripeAudit.stripe_exchange_rate != null ? stripeAudit.stripe_exchange_rate : (txn.stripe_exchange_rate || null),
    stripe_fee:                 stripeAudit.stripe_fee != null ? stripeAudit.stripe_fee : (txn.stripe_fee || null),
    stripe_settlement_currency: stripeAudit.stripe_settlement_currency || txn.stripe_settlement_currency || null,
    stripe_settlement_amount:   stripeAudit.stripe_settlement_amount != null ? stripeAudit.stripe_settlement_amount : (txn.stripe_settlement_amount || null),
  });

  // A unique index on payments.gateway_order_id turns a duplicate into error
  // 23505. That means another path already wrote the ledger row, which is not a
  // failure — treat it as success and skip the funding bump.
  if (error) {
    if (error.code === "23505") {
      console.log(`Ledger row for session ${sessionId} already exists — skipping.`);
      return;
    }
    throw new Error(`Could not write payments row: ${error.message}`);
  }

  // ── Authoritative USD Campaign Funding Credit ──
  // Credits ONLY the USD accounting amount. Never mixes raw foreign currency units.
  await applyCampaignFunding(txn.campaign_id, accountingAmount, 1);
  console.log(`Campaign ${txn.campaign_id} credited +$${accountingAmount} USD (from charged ${txn.amount} ${txn.currency} @ rate ${exchangeRate}).`);
}

// Look up the transaction behind a Checkout Session and credit it exactly once.
async function confirmDonationBySession(session) {
  const txnId = session.metadata?.transactionId || session.client_reference_id;

  let txn = null;
  if (txnId) {
    const { data } = await supabaseAdmin
      .from("payment_transactions")
      .select("*")
      .eq("id", txnId)
      .maybeSingle();
    txn = data;
  }
  if (!txn) {
    const { data } = await supabaseAdmin
      .from("payment_transactions")
      .select("*")
      .eq("gateway_order_id", session.id)
      .maybeSingle();
    txn = data;
  }
  if (!txn) {
    console.warn(`No transaction found for Stripe session ${session.id}.`);
    return { credited: false, reason: "transaction-not-found", txn: null };
  }

  const paymentIntentId = session.payment_intent || session.id;

  // Retrieve processor-side audit details from Stripe (Charge, Balance Transaction, Fees, FX)
  let stripeAudit = {
    stripe_payment_intent_id: typeof paymentIntentId === "string" ? paymentIntentId : null,
    stripe_charge_id: null,
    stripe_balance_transaction_id: null,
    stripe_exchange_rate: null,
    stripe_fee: null,
    stripe_settlement_currency: null,
    stripe_settlement_amount: null,
  };

  if (stripe && typeof paymentIntentId === "string" && paymentIntentId.startsWith("pi_")) {
    try {
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ["latest_charge.balance_transaction"],
      });
      if (pi.latest_charge) {
        stripeAudit.stripe_charge_id = typeof pi.latest_charge === "string" ? pi.latest_charge : (pi.latest_charge.id || null);
        const bt = typeof pi.latest_charge === "object" ? pi.latest_charge.balance_transaction : null;
        if (bt && typeof bt === "object") {
          stripeAudit.stripe_balance_transaction_id = bt.id || null;
          stripeAudit.stripe_exchange_rate = bt.exchange_rate != null ? Number(bt.exchange_rate) : null;
          stripeAudit.stripe_fee = bt.fee != null ? Math.round(Number(bt.fee)) / 100 : null;
          stripeAudit.stripe_settlement_currency = bt.currency ? bt.currency.toUpperCase() : null;
          stripeAudit.stripe_settlement_amount = bt.amount != null ? Math.round(Number(bt.amount)) / 100 : null;
        }
      }
    } catch (expandErr) {
      console.warn(`Could not expand Stripe PaymentIntent ${paymentIntentId}: ${expandErr.message}`);
    }
  }

  const customerEmail = session.customer_details?.email || session.customer_email || null;
  const emailToSet = (!txn.donor_email && customerEmail) ? customerEmail : null;
  const claimed = await claimTransaction(txn.id, paymentIntentId, emailToSet, stripeAudit);
  if (!claimed) {
    return { credited: false, reason: "already-credited", txn };
  }

  await recordCreditedPayment(claimed, paymentIntentId, session.id, stripeAudit);
  console.log(`Credited donation: session=${session.id} txn=${claimed.id} amount=${claimed.amount}`);
  return { credited: true, reason: "credited", txn: claimed };
}

// Flip a membership on. Also writes a membership_payments audit row when that
// table exists, so a subscription is never an untraceable boolean.
async function activateMembership(session) {
  const userId = session.metadata?.userId || session.client_reference_id;
  if (!userId) {
    console.warn(`Membership session ${session.id} carries no user id.`);
    return false;
  }

  const tier = session.metadata?.tier || DEFAULT_MEMBERSHIP_TIER;

  // Subscription mode: pull the live subscription so the paid-through date and
  // status come from Stripe rather than being assumed.
  let subscription = null;
  if (session.subscription && stripe) {
    try {
      subscription = await stripe.subscriptions.retrieve(
        typeof session.subscription === "string" ? session.subscription : session.subscription.id
      );
    } catch (err) {
      console.warn(`Could not load subscription for session ${session.id}: ${err.message}`);
    }
  }

  const profileUpdate = { is_subscribed: true };
  if (subscription) {
    profileUpdate.stripe_customer_id = typeof subscription.customer === "string" ? subscription.customer : null;
    profileUpdate.stripe_subscription_id = subscription.id;
    profileUpdate.subscription_status = subscription.status;
    profileUpdate.subscription_tier = tier;
    profileUpdate.subscription_period_end = periodEndISO(subscription);
  }

  const { error } = await supabaseAdmin.from("profiles").update(profileUpdate).eq("id", userId);
  if (error) {
    // If migration 0004 has not been applied the new columns do not exist yet.
    // Access must still be granted — the member has paid.
    if (isMissingColumnError(error)) {
      console.warn("Subscription columns missing — apply migration 0004. Falling back to is_subscribed only.");
      const { error: fallbackErr } = await supabaseAdmin
        .from("profiles").update({ is_subscribed: true }).eq("id", userId);
      if (fallbackErr) throw new Error(`Could not activate membership: ${fallbackErr.message}`);
    } else {
      throw new Error(`Could not activate membership: ${error.message}`);
    }
  }

  const amount = Number(session.metadata?.amount) || (session.amount_total || 0) / 100;
  await recordMembershipPayment({
    userId,
    tier,
    amount,
    currency: session.currency,
    sessionId: session.id,
    invoiceId: typeof session.invoice === "string" ? session.invoice : session.invoice?.id || null,
    subscriptionId: subscription?.id || null,
    subscription,
  });

  console.log(`Membership activated for user ${userId} (${tier}, ${subscription?.status || "one-off"}).`);
  return true;
}

/** Stripe moved the paid-through date onto items in newer API versions. */
function periodEndISO(subscription) {
  const raw =
    subscription.current_period_end ??
    subscription.items?.data?.[0]?.current_period_end ??
    null;
  return raw ? new Date(raw * 1000).toISOString() : null;
}

/** One ledger row per paid invoice. Idempotent via the unique invoice index. */
async function recordMembershipPayment({
  userId, tier, amount, currency, sessionId, invoiceId, subscriptionId, subscription,
}) {
  const row = {
    user_id:                    userId,
    tier:                       tier || DEFAULT_MEMBERSHIP_TIER,
    amount,
    currency:                   (currency || PLATFORM_CURRENCY).toUpperCase(),
    payment_gateway:            "stripe",
    stripe_checkout_session_id: sessionId || null,
    stripe_invoice_id:          invoiceId || null,
    stripe_subscription_id:     subscriptionId || null,
    status:                     "succeeded",
  };
  if (subscription) {
    const start = subscription.current_period_start ?? subscription.items?.data?.[0]?.current_period_start;
    if (start) row.period_start = new Date(start * 1000).toISOString();
    row.period_end = periodEndISO(subscription);
  }

  const { error } = await supabaseAdmin.from("membership_payments").insert(row);
  // 23505 = duplicate invoice, i.e. a webhook retry. That is success, not failure.
  if (error && error.code !== "23505") {
    console.warn(`Membership ledger not written: ${error.message}`);
  }
}

/**
 * A renewal invoice was paid. Extends the paid-through date and records the
 * charge. This is what makes the membership genuinely recurring.
 */
async function handleInvoicePaid(invoice) {
  const subscriptionId = typeof invoice.subscription === "string"
    ? invoice.subscription
    : invoice.subscription?.id;
  if (!subscriptionId || !stripe) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = subscription.metadata?.userId;
  if (!userId) {
    console.warn(`Subscription ${subscriptionId} has no userId in metadata; cannot credit renewal.`);
    return;
  }

  const tier = subscription.metadata?.tier || DEFAULT_MEMBERSHIP_TIER;
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({
      is_subscribed: true,
      subscription_status: subscription.status,
      subscription_tier: tier,
      subscription_period_end: periodEndISO(subscription),
      stripe_subscription_id: subscription.id,
    })
    .eq("id", userId);
  if (error && !isMissingColumnError(error)) {
    throw new Error(`Could not extend membership: ${error.message}`);
  }

  await recordMembershipPayment({
    userId,
    tier,
    amount: (invoice.amount_paid || 0) / 100,
    currency: invoice.currency,
    sessionId: null,
    invoiceId: invoice.id,
    subscriptionId: subscription.id,
    subscription,
  });

  console.log(`Membership renewed for user ${userId} until ${periodEndISO(subscription)}.`);
}

/**
 * Billing stopped — cancelled, or Stripe gave up after repeated failures.
 * Revokes access, which the old one-off model could never do.
 */
async function handleSubscriptionEnded(subscription) {
  const userId = subscription.metadata?.userId;
  if (!userId) {
    console.warn(`Subscription ${subscription.id} ended but carries no userId.`);
    return;
  }

  const { error } = await supabaseAdmin
    .from("profiles")
    .update({
      is_subscribed: false,
      subscription_status: subscription.status || "canceled",
      subscription_period_end: periodEndISO(subscription),
    })
    .eq("id", userId);

  if (error && isMissingColumnError(error)) {
    await supabaseAdmin.from("profiles").update({ is_subscribed: false }).eq("id", userId);
  } else if (error) {
    throw new Error(`Could not revoke membership: ${error.message}`);
  }

  console.log(`Membership revoked for user ${userId} (subscription ${subscription.status}).`);
}

/**
 * A renewal payment failed. Access is NOT pulled here — Stripe retries on its
 * own dunning schedule and only gives up later, at which point
 * customer.subscription.deleted arrives. Pulling access on the first failure
 * would lock out members over a transient card decline.
 */
async function handleInvoicePaymentFailed(invoice) {
  const subscriptionId = typeof invoice.subscription === "string"
    ? invoice.subscription
    : invoice.subscription?.id;
  if (!subscriptionId || !stripe) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = subscription.metadata?.userId;
  if (!userId) return;

  const { error } = await supabaseAdmin
    .from("profiles")
    .update({ subscription_status: subscription.status })
    .eq("id", userId);
  if (error && !isMissingColumnError(error)) {
    console.warn(`Could not record payment failure: ${error.message}`);
  }

  console.warn(`Membership payment failed for user ${userId} (status now ${subscription.status}).`);
}

// Close out a session that will never be paid. Guarded so it can never overwrite
// an already-credited transaction.
async function markTransactionTerminal(session, newStatus) {
  const txnId = session.metadata?.transactionId || session.client_reference_id;
  const query = supabaseAdmin
    .from("payment_transactions")
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq("webhook_verified", false);

  const { error } = txnId
    ? await query.eq("id", txnId)
    : await query.eq("gateway_order_id", session.id);

  if (error) throw new Error(`Could not mark transaction ${newStatus}: ${error.message}`);
  console.log(`Transaction for session ${session.id} marked ${newStatus}.`);
}

// ─────────────────────────────────────────────────────────────────────────────
// STALE TRANSACTION REAPER
//
// A payment_transactions row is written before the Stripe session is created. If
// the caller abandons Checkout, the session creation fails, or a webhook is
// missed, the row is stranded at "pending" forever. Stripe Checkout Sessions
// expire after 24h, so anything older than that has definitively resolved one
// way or the other — we ask Stripe which, and settle our books accordingly.
//
// This also RECOVERS money: if a session was actually paid but we never heard
// about it (exactly the situation the broken webhook created), this credits it.
// ─────────────────────────────────────────────────────────────────────────────
const REAP_AFTER_MS = 24 * 60 * 60 * 1000;
const REAP_THROTTLE_MS = 10 * 60 * 1000;
let lastReapAt = 0;

async function reapStalePendingTransactions() {
  if (!stripe) return { reaped: 0, recovered: 0, skipped: true };

  const cutoff = new Date(Date.now() - REAP_AFTER_MS).toISOString();
  const { data: stale, error } = await supabaseAdmin
    .from("payment_transactions")
    .select("id, gateway_order_id, campaign_id, amount, created_at")
    .eq("status", "pending")
    .eq("webhook_verified", false)
    .lt("created_at", cutoff)
    .limit(50);

  if (error) {
    console.error("Reaper lookup failed:", error.message);
    return { reaped: 0, recovered: 0 };
  }
  if (!stale || stale.length === 0) return { reaped: 0, recovered: 0 };

  let reaped = 0;
  let recovered = 0;

  for (const txn of stale) {
    try {
      // No session id means Stripe was never reached — nothing to reconcile.
      if (!txn.gateway_order_id) {
        await supabaseAdmin
          .from("payment_transactions")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("id", txn.id);
        reaped++;
        continue;
      }

      const session = await stripe.checkout.sessions.retrieve(txn.gateway_order_id);

      if (session.payment_status === "paid") {
        // Money was actually taken. Credit it now — confirmDonationBySession is
        // idempotent, so this is safe even if a webhook lands at the same time.
        await confirmDonationBySession(session);
        recovered++;
        console.log(`Reaper RECOVERED a paid-but-uncredited donation: txn ${txn.id}`);
      } else {
        await supabaseAdmin
          .from("payment_transactions")
          .update({
            status: session.status === "expired" ? "cancelled" : "failed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", txn.id);
        reaped++;
      }
    } catch (err) {
      console.warn(`Reaper could not resolve txn ${txn.id}: ${err.message}`);
    }
  }

  if (reaped || recovered) {
    console.log(`Reaper finished: ${reaped} settled, ${recovered} recovered.`);
  }
  return { reaped, recovered };
}

// Fire-and-forget, throttled per instance. Never blocks the caller's request.
function maybeReapInBackground() {
  const now = Date.now();
  if (now - lastReapAt < REAP_THROTTLE_MS) return;
  lastReapAt = now;
  reapStalePendingTransactions().catch((err) =>
    console.error("Background reaper failed:", err.message)
  );
}

// Reverse a refunded charge in our own books.
// Handles both full refunds and proportional partial refunds atomically via PostgreSQL RPC.
// Within a single database transaction, updates payments, payment_transactions,
// and adjusts campaign raised amount and backer count. Fails closed with zero application fallback.
async function handleChargeRefunded(charge) {
  const paymentIntentId = charge?.payment_intent;
  if (!paymentIntentId) {
    console.warn("[Stripe Webhook] charge.refunded event received without payment_intent ID.");
    return { success: false, error: "MISSING_PAYMENT_INTENT" };
  }

  const totalChargeSubunits = Number(charge?.amount);
  const cumulativeRefundedSubunits = Number(charge?.amount_refunded);
  const isRefunded = Boolean(charge?.refunded);

  // Invoke atomic database transaction via RPC:
  // Serialized by advisory lock & row lock, updates all 3 tables atomically,
  // or rolls back entirely if any table update fails.
  const { data, error } = await supabaseAdmin.rpc("record_charge_refund", {
    p_payment_intent_id: paymentIntentId,
    p_charge_amount: totalChargeSubunits,
    p_charge_amount_refunded: cumulativeRefundedSubunits,
    p_is_refunded: isRefunded,
  });

  if (error) {
    console.error(`[Stripe Webhook] Error calling record_charge_refund for ${paymentIntentId}:`, error.message);
    throw new Error(`Failed to record charge refund atomically: ${error.message}`);
  }

  if (!data || data.success === false) {
    if (data?.error === "PAYMENT_NOT_FOUND") {
      // Reconcile: Check if an in-flight transaction exists for this payment intent.
      // If found, the checkout session confirmation is currently in progress; fail closed so Stripe retries.
      const { data: inFlightTxn, error: inFlightErr } = await supabaseAdmin
        .from("payment_transactions")
        .select("id, status")
        .or(`gateway_payment_id.eq.${paymentIntentId},stripe_payment_intent_id.eq.${paymentIntentId}`)
        .maybeSingle();

      if (inFlightErr) {
        console.error(
          `[Stripe Webhook] Database error checking in-flight transactions for ${paymentIntentId}:`,
          inFlightErr.message || inFlightErr
        );
        throw new Error(
          `Database error checking in-flight transactions for ${paymentIntentId}: ${inFlightErr.message || inFlightErr}`
        );
      }

      if (inFlightTxn) {
        console.warn(
          `[Stripe Webhook] Refund for ${paymentIntentId} arrived before payment record was credited (in-flight txn ${inFlightTxn.id}, status=${inFlightTxn.status}). Failing closed for Stripe retry.`
        );
        throw new Error(
          `Payment record not yet available for ${paymentIntentId} (in-flight transaction ${inFlightTxn.id}); failing closed so Stripe retries.`
        );
      }

      console.warn(
        `[Stripe Webhook] [UNMAPPED REFUND RECONCILIATION] Refund for ${paymentIntentId} has no matching payments or transactions row. Logged for audit reconciliation.`
      );
      return data;
    }
    console.error(`[Stripe Webhook] Atomic refund returned failure for ${paymentIntentId}:`, data?.message || data?.error);
    throw new Error(`Atomic refund failed [${data?.error || "ERROR"}]: ${data?.message || data?.error || "Unknown error"}`);
  }

  if (data.action === "already_refunded") {
    console.log(
      `[Stripe Webhook] Refund for ${paymentIntentId} already recorded (status=${data.status || "unchanged"}). No incremental reversal needed.`
    );
    return data;
  }

  // Audit discrepancy reporting
  if (data.accounting_discrepancy) {
    console.warn(
      `[Stripe Webhook] [ACCOUNTING DISCREPANCY] Refund for ${paymentIntentId} caused campaign ${data.campaign_id} ` +
      `deficit: -$${data.raised_amount_deficit_usd} USD, backer deficit: ${data.backers_count_deficit}. Logged for audit reconciliation.`
    );
  }

  if (data.legacy_reconciliation) {
    console.warn(
      `[Stripe Webhook] [LEGACY REFUND RECONCILIATION] Processed refund for legacy payment ${data.payment_id} (${paymentIntentId}) without payment_transactions row.`
    );
  }

  console.log(
    `[Stripe Webhook] Atomic refund applied for payment ${data.payment_id}: -$${data.incremental_reversal_usd} USD reversal ` +
    `(Cumulative: $${data.target_cumulative_refund_usd} USD, status=${data.action}, backerDelta=${data.backer_delta}).`
  );
  return data;
}

/**
 * Synchronize connected Stripe account lifecycle changes to public.profiles.
 */
// handleConnectAccountUpdated lives further down this file, next to the other
// Connect helpers. A second, near-identical copy used to sit here — and because
// a later function declaration silently replaces an earlier one, this copy never
// ran. Anyone reading it would have been reasoning about dead code.

// ── Endpoint 3: Verify Stripe Session (browser return flow) ───────────────────
//
// The webhook is the authority for confirming payment. This endpoint exists so
// the success page can show a result immediately, and as a safety net if the
// webhook is delayed or not yet configured in the Stripe dashboard. It shares
// the same claim-once helpers, so it can never double-credit alongside the
// webhook. It reports status only — it does not return donor details.
app.get("/api/payments/stripe/verify-session", async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  try {
    const sessionId =
      req.query.sessionId || req.query.session_id ||
      req.body?.sessionId || req.body?.session_id;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session) {
      return res.status(404).json({ error: "That payment session could not be found." });
    }

    if (session.payment_status !== "paid") {
      return res.status(202).json({
        success:       false,
        status:        session.payment_status,
        pending:       session.payment_status === "unpaid",
        error:         "This payment has not completed yet.",
      });
    }

    if (session.metadata?.type === "membership") {
      await activateMembership(session);
      return res.status(200).json({
        success:      true,
        status:       "paid",
        isSubscribed: true,
        tier:         session.metadata.tier || DEFAULT_MEMBERSHIP_TIER,
        returnTo:     session.metadata.returnTo || "/creator/portfolio",
      });
    }

    const result = await confirmDonationBySession(session);
    if (!result.txn) {
      return res.status(404).json({ error: "No contribution record matches that session." });
    }

    // Deliberately narrow: status and receipt only, no donor PII.
    return res.status(200).json({
      success:         true,
      status:          "paid",
      alreadyRecorded: !result.credited,
      receipt:         result.txn.receipt,
      amount:          Number(result.txn.amount) || 0,
      amountToCreator: Number(result.txn.amount_to_creator) || 0,
      platformFee:     Number(result.txn.platform_fee) || 0,
    });

  } catch (err) {
    console.error("Error in verify-session:", err);
    return res.status(500).json({ error: "Could not verify that payment. Please contact support." });
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// DATABASE-BACKED DISTRIBUTED WEBHOOK EVENT CLAIM & CONCURRENCY CONTROL
//
// Guarantees cross-instance concurrency safety across independent Vercel serverless
// execution environments without relying on process-local memory.
//
// 1. First delivery atomically inserts { event_id, processed: false, received_at: now }.
//    PostgreSQL unique index (payment_webhooks_event_id_key) guarantees exactly ONE instance wins.
// 2. Peer deliveries / retries encounter Postgres 23505 (unique_violation).
// 3. If the event is already processed (processed === true), returns HTTP 200 duplicate immediately.
// 4. If unprocessed (processed === false), peer instances poll briefly (up to maxWaitMs) to
//    allow the active instance to complete. If it completes, HTTP 200 duplicate is returned.
// 5. If the active instance fails or times out (stale cutoff), the retry delivery atomically
//    claims the event via conditional UPDATE (eq processed false, or received_at is null or <= staleCutoff).
// 6. Fail closed: Any non-23505 insert error returns HTTP 500 so Stripe retries. Never process
//    without an audit record or event_id.
// ─────────────────────────────────────────────────────────────────────────────
const CLAIM_TIMEOUT_MS = Number(process.env.WEBHOOK_CLAIM_TIMEOUT_MS) || 30000;
const CONCURRENT_WAIT_MS = Number(process.env.WEBHOOK_CONCURRENT_WAIT_MS) || 3000;
const CONCURRENT_POLL_INTERVAL_MS = 250;

async function claimWebhookEvent(client, event, options = {}) {
  const claimTimeoutMs = options.claimTimeoutMs || CLAIM_TIMEOUT_MS;
  const maxWaitMs = options.maxWaitMs !== undefined ? options.maxWaitMs : CONCURRENT_WAIT_MS;
  const pollIntervalMs = options.pollIntervalMs || CONCURRENT_POLL_INTERVAL_MS;

  if (!event || !event.id) {
    return { status: "failed", error: "Missing event or event.id" };
  }

  const claimTime = new Date().toISOString();
  const claimToken = crypto.randomUUID();
  const row = {
    gateway: "stripe",
    event_type: event.type,
    payload: {
      ...event,
      claim_token: claimToken,
      _claim: {
        token: claimToken,
        claimed_at: claimTime,
      },
    },
    processed: false,
    event_id: event.id,
    received_at: claimTime,
  };

  // 1. Attempt atomic INSERT for first-time delivery
  let insertRes;
  try {
    insertRes = await client
      .from("payment_webhooks")
      .insert(row)
      .select("id")
      .maybeSingle();
  } catch (err) {
    console.error(`[Stripe Webhook] Exception during initial audit insert for event ${event.id}:`, err.message || err);
    return { status: "failed", error: err.message || "Database insert exception" };
  }

  const { data: inserted, error: insertErr } = insertRes || {};
  const insertedId = inserted?.id || (Array.isArray(inserted) && inserted[0]?.id);

  if (!insertErr && insertedId) {
    return { status: "claimed", auditId: insertedId, claimToken };
  }

  // Fail closed if insert fails for any reason OTHER than unique constraint violation (23505).
  // Never fall back to unkeyed inserts or proceed without an audit record.
  if (insertErr && insertErr.code !== "23505") {
    console.error(`[Stripe Webhook] Failed to record audit log for event ${event.id}:`, insertErr.message);
    return { status: "failed", error: insertErr.message };
  }

  // 2. Duplicate event_id (23505): Check current audit status
  let selectRes;
  try {
    selectRes = await client
      .from("payment_webhooks")
      .select("id, processed, received_at, payload")
      .eq("event_id", event.id)
      .maybeSingle();
  } catch (err) {
    console.error(`[Stripe Webhook] Exception querying existing audit record for event ${event.id}:`, err.message || err);
    return { status: "failed", error: err.message || "Database select exception" };
  }

  const { data: existing, error: selectErr } = selectRes || {};

  if (selectErr) {
    console.error(`[Stripe Webhook] Error querying audit record for event ${event.id}:`, selectErr.message);
    return { status: "failed", error: selectErr.message };
  }

  if (!existing) {
    console.warn(`[Stripe Webhook] Unique constraint 23505 for event ${event.id} but record not found.`);
    return { status: "failed", error: "Record not found" };
  }

  // 2A. Already successfully processed: safe to acknowledge HTTP 200 without reprocessing
  if (existing.processed === true) {
    return { status: "already_processed" };
  }

  // 2B. Not processed: Check if actively held by a peer instance
  let currentRecord = existing;
  const lastClaimTime = currentRecord.received_at ? new Date(currentRecord.received_at).getTime() : 0;
  const isClaimActive = (Date.now() - lastClaimTime) < claimTimeoutMs;

  if (isClaimActive && maxWaitMs > 0) {
    const pollStart = Date.now();
    while (Date.now() - pollStart < maxWaitMs) {
      await new Promise((r) => setTimeout(r, pollIntervalMs));
      try {
        const { data: polled } = await client
          .from("payment_webhooks")
          .select("id, processed, received_at, payload")
          .eq("event_id", event.id)
          .maybeSingle();

        if (polled) {
          currentRecord = polled;
          if (polled.processed === true) {
            return { status: "already_processed" };
          }
          const polledClaimTime = polled.received_at ? new Date(polled.received_at).getTime() : 0;
          if (Date.now() - polledClaimTime >= claimTimeoutMs) {
            break; // Active claim expired or peer released it
          }
        }
      } catch (_) {}
    }
  }

  // 2C. Atomically claim the retry using conditional update
  const staleCutoffIso = new Date(Date.now() - claimTimeoutMs).toISOString();
  const retryClaimTime = new Date().toISOString();
  const retryClaimToken = crypto.randomUUID();

  let updateRes;
  try {
    updateRes = await client
      .from("payment_webhooks")
      .update({
        received_at: retryClaimTime,
        payload: {
          ...(typeof currentRecord.payload === "object" && currentRecord.payload !== null ? currentRecord.payload : event),
          claim_token: retryClaimToken,
          _claim: {
            token: retryClaimToken,
            claimed_at: retryClaimTime,
          },
        },
      })
      .eq("event_id", event.id)
      .eq("processed", false)
      .or(`received_at.is.null,received_at.lte.${staleCutoffIso}`)
      .select("id")
      .maybeSingle();
  } catch (err) {
    console.error(`[Stripe Webhook] Exception acquiring retry claim for event ${event.id}:`, err.message || err);
    return { status: "failed", error: err.message || "Database update exception" };
  }

  const { data: claimedRow, error: claimErr } = updateRes || {};

  if (claimErr) {
    console.error(`[Stripe Webhook] Error acquiring retry claim for event ${event.id}:`, claimErr.message);
    return { status: "failed", error: claimErr.message };
  }

  const claimedId = claimedRow?.id || (Array.isArray(claimedRow) && claimedRow[0]?.id);
  if (claimedId) {
    return { status: "claimed", auditId: claimedId, claimToken: retryClaimToken };
  }

  // Peer instance holds active claim or updated the row
  return { status: "in_flight" };
}

/**
 * Atomically marks a webhook event as successfully processed,
 * fenced by auditId and claimToken.
 *
 * Guarantees:
 * 1. Checks Supabase update error.
 * 2. Verifies that exactly the expected audit record matching claimToken was updated.
 * 3. Fails closed (returns { success: false }) if update fails, errors, or updates 0 rows.
 * 4. Fenced: If another instance took over the claim (claimToken changed), updates 0 rows and fails.
 */
async function completeWebhookEventClaim(client, auditId, claimToken) {
  if (!auditId || !claimToken || !client) {
    return { success: false, error: "Missing auditId, claimToken, or client for completion" };
  }

  try {
    const { data, error } = await client
      .from("payment_webhooks")
      .update({ processed: true })
      .eq("id", auditId)
      .eq("payload->>claim_token", claimToken)
      .select("id");

    if (error) {
      console.error(`[Stripe Webhook] Error marking audit record ${auditId} as processed:`, error.message);
      return { success: false, error: error.message };
    }

    const updated = Boolean(data && (Array.isArray(data) ? data.length > 0 : Boolean(data.id)));
    if (!updated) {
      console.error(`[Stripe Webhook] Claim fencing violation for audit ${auditId} (token mismatch or lease expired). 0 rows updated.`);
      return { success: false, error: "Claim fencing violation: lease expired or claim token mismatch" };
    }

    const updatedId = Array.isArray(data) ? data[0].id : data.id;
    return { success: true, updatedId };
  } catch (err) {
    console.error(`[Stripe Webhook] Exception marking audit record ${auditId} as processed:`, err.message || err);
    return { success: false, error: err.message || "Database exception during completion" };
  }
}

/**
 * Gracefully release a webhook claim when processing fails,
 * resetting received_at to 1970-01-01 so retries do not have to wait for claimTimeoutMs.
 *
 * Fenced by auditId AND claimToken:
 * An expired processor CANNOT release a claim that was taken over by another instance.
 */
async function releaseWebhookEventClaim(client, auditId, claimToken) {
  if (!auditId || !claimToken || !client) {
    return { success: false, error: "Missing auditId, claimToken, or client for release" };
  }
  try {
    const { data, error } = await client
      .from("payment_webhooks")
      .update({
        received_at: new Date(0).toISOString(),
      })
      .eq("id", auditId)
      .eq("processed", false)
      .eq("payload->>claim_token", claimToken)
      .select("id");

    if (error) {
      console.warn(`[Stripe Webhook] Failed to release claim for audit ID ${auditId}:`, error.message);
      return { success: false, error: error.message };
    }

    const released = Boolean(data && (Array.isArray(data) ? data.length > 0 : Boolean(data.id)));
    return { success: released };
  } catch (err) {
    console.warn(`[Stripe Webhook] Exception releasing claim for audit ID ${auditId}:`, err.message);
    return { success: false, error: err.message };
  }
}

// ── Endpoint 4: Stripe Webhook — the authority for confirming payment ─────────
//
// This route is registered with express.raw() AND excluded from the global JSON
// parser via RAW_BODY_PATHS at the top of this file. Both are required: if
// express.json() runs first it consumes the stream and constructEvent() receives
// a parsed object, which makes signature verification fail on every event.
app.post(
  ["/api/payments/stripe/webhook", "/api/stripe/webhook"],
  express.raw({ type: "application/json" }),
  async (req, res) => {
    if (!stripe) {
      return res.status(503).send("Stripe is not configured.");
    }
    const webhookSecrets = getWebhookSecrets();
    if (webhookSecrets.length === 0) {
      console.error("No valid Stripe webhook secret configured (STRIPE_PLATFORM_WEBHOOK_SECRET / STRIPE_CONNECT_WEBHOOK_SECRET / STRIPE_WEBHOOK_SECRET) — refusing to process unverified webhooks.");
      return res.status(500).send("Webhook secret not configured.");
    }

    const signature = req.headers["stripe-signature"];
    if (!signature) {
      return res.status(400).send("Missing stripe-signature header.");
    }

    // Guard against a hosting platform that pre-parses the body. Without the raw
    // bytes, verification is impossible and we must not fall back to trusting
    // an unverified payload.
    if (!Buffer.isBuffer(req.body)) {
      console.error(
        "Webhook body is not a Buffer — raw body was consumed upstream. " +
        "Signature verification cannot proceed."
      );
      return res.status(500).send("Raw request body unavailable.");
    }

    let event = null;
    let verificationError = null;

    // Verify HMAC-SHA256 signature against configured webhook secrets (supports both Platform and Connect webhooks)
    for (const secretItem of webhookSecrets) {
      try {
        event = stripe.webhooks.constructEvent(req.body, signature, secretItem.secret);
        break; // Verified successfully
      } catch (err) {
        verificationError = err;
      }
    }

    if (!event) {
      console.warn("Stripe webhook signature verification failed across all configured secrets:", verificationError?.message);
      return res.status(400).send(`Webhook Error: ${verificationError?.message}`);
    }

    // Concurrency control: Atomic database-backed event claim across independent instances
    const claim = await claimWebhookEvent(supabaseAdmin, event);

    if (claim.status === "already_processed") {
      console.log(`Duplicate Stripe event ${event.id} already processed.`);
      return res.status(200).json({ received: true, duplicate: true });
    }

    if (claim.status === "in_flight") {
      console.warn(`[Stripe Webhook] Event ${event.id} is currently in-flight on another instance. Yielding.`);
      return res.status(500).json({ error: "Concurrent webhook processing in progress. Event will be retried." });
    }

    if (claim.status === "failed") {
      console.error(`[Stripe Webhook] Claim failure for event ${event.id}:`, claim.error);
      return res.status(500).json({ error: "Failed to record webhook audit log." });
    }

    if (claim.status !== "claimed" || !claim.auditId || !claim.claimToken) {
      console.error(`[Stripe Webhook] Invalid claim state for event ${event.id}: status=${claim?.status}, auditId=${claim?.auditId}, hasToken=${Boolean(claim?.claimToken)}`);
      return res.status(500).json({ error: "Failed to establish valid webhook claim token." });
    }

    const auditId = claim.auditId;
    const claimToken = claim.claimToken;

    try {
      // Do the work BEFORE responding. Returning 200 early would tell Stripe the
      // event was handled even when it failed, and Stripe would never retry.
      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const session = event.data.object;
          if (session.metadata?.type === "membership") {
            await activateMembership(session);
          } else if (session.payment_status === "paid") {
            await confirmDonationBySession(session);
          } else {
            // Asynchronous method (e.g. some bank debits) — wait for
            // async_payment_succeeded before crediting anything.
            console.log(
              `Session ${session.id} completed with payment_status=` +
              `${session.payment_status}; awaiting settlement.`
            );
          }
          break;
        }

        case "checkout.session.async_payment_failed":
          await markTransactionTerminal(event.data.object, "failed");
          break;

        case "payment_intent.succeeded":
          console.log(`[Stripe Webhook] PaymentIntent ${event.data.object.id} succeeded (primary campaign accounting handled by checkout.session.completed).`);
          break;

        case "payment_intent.payment_failed":
          console.warn(`[Stripe Webhook] PaymentIntent ${event.data.object.id} failed: ${event.data.object.last_payment_error?.message || 'Payment declined'}`);
          break;

        // ── Membership subscription lifecycle ──────────────────────────────
        // invoice.paid covers the first charge AND every renewal. Skipping the
        // first one here would double-credit alongside checkout.session.completed,
        // so only subscription_cycle (and later) invoices are treated as renewals.
        case "invoice.paid": {
          const invoice = event.data.object;
          if (invoice.billing_reason === "subscription_create") {
            console.log(`Initial invoice ${invoice.id} handled by checkout.session.completed.`);
          } else if (invoice.subscription) {
            await handleInvoicePaid(invoice);
          }
          break;
        }

        case "invoice.payment_failed":
          await handleInvoicePaymentFailed(event.data.object);
          break;

        case "customer.subscription.updated": {
          // Covers plan changes, pauses, and dunning state transitions.
          const sub = event.data.object;
          if (["canceled", "unpaid", "incomplete_expired"].includes(sub.status)) {
            await handleSubscriptionEnded(sub);
          } else if (sub.metadata?.userId) {
            const { error } = await supabaseAdmin
              .from("profiles")
              .update({
                subscription_status: sub.status,
                subscription_period_end: periodEndISO(sub),
              })
              .eq("id", sub.metadata.userId);
            if (error && !isMissingColumnError(error)) {
              throw new Error(`Could not sync subscription: ${error.message}`);
            }
          }
          break;
        }

        case "customer.subscription.deleted":
          await handleSubscriptionEnded(event.data.object);
          break;

        case "checkout.session.expired":
          await markTransactionTerminal(event.data.object, "cancelled");
          break;

        case "charge.refunded":
          await handleChargeRefunded(event.data.object);
          break;

        case "account.updated":
          await handleConnectAccountUpdated(event.data.object);
          break;

        case "account.application.authorized": {
          const accountId = event.data.object?.id || event.data.object?.account || event.account;
          console.log(`[Stripe Connect Webhook] Account authorized: ${accountId}`);
          if (accountId && stripe) {
            try {
              const liveAccount = await stripe.accounts.retrieve(accountId);
              await handleConnectAccountUpdated(liveAccount);
            } catch (err) {
              console.warn(`[Stripe Connect Webhook] Could not retrieve authorized account ${accountId}:`, err.message);
            }
          }
          break;
        }

        case "account.application.deauthorized": {
          const accountId = event.data.object?.id || event.data.object?.account || event.account;
          console.log(`[Stripe Connect Webhook] Account deauthorized: ${accountId}`);
          if (accountId) {
            await supabaseAdmin
              .from("profiles")
              .update({
                stripe_onboarding_status: "not_connected",
                stripe_charges_enabled: false,
                stripe_payouts_enabled: false,
                stripe_account_updated_at: new Date().toISOString(),
              })
              .eq("stripe_account_id", accountId);
          }
          break;
        }

        case "capability.updated": {
          const capability = event.data.object;
          const accountId = capability?.account || event.account;
          console.log(`[Stripe Connect Webhook] Capability updated for account: ${accountId}`);
          if (accountId && stripe) {
            try {
              const liveAccount = await stripe.accounts.retrieve(accountId);
              await handleConnectAccountUpdated(liveAccount);
            } catch (err) {
              console.warn(`[Stripe Connect Webhook] Could not retrieve account for capability update:`, err.message);
            }
          }
          break;
        }

        // ─────────────────────────────────────────────────────────────
        // STRIPE CONNECT BANK PAYOUT WEBHOOKS (CREATOR-LEVEL DECOUPLED)
        // Tracks Stripe Payout objects (po_...) in creator_bank_payouts.
        // Concurrency-safe, terminal-state protected, ownership verified.
        // The atomic database function record_creator_bank_payout is the ONLY write path.
        // Never mutates individual campaign_payouts records under any circumstances.
        // ─────────────────────────────────────────────────────────────
        case "payout.created":
        case "payout.updated":
        case "payout.paid":
        case "payout.failed": {
          const payout = event.data?.object;
          const connectedAccountId = event.account;

          // 1. Strict Event Timestamp Validation (Never use Date.now() fallback)
          if (typeof event.created !== "number" || !Number.isSafeInteger(event.created) || event.created <= 0) {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type}: Missing or invalid event.created timestamp (${event.created}).`);
            break;
          }
          const eventTimeMs = event.created * 1000;
          const eventTimeIso = new Date(eventTimeMs).toISOString();

          // 2. Strict Payload Validation (Fail safe, no ambiguous defaults)
          if (!payout || typeof payout.id !== "string" || !payout.id.startsWith("po_")) {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type}: Invalid or missing payout ID.`);
            break;
          }

          if (!connectedAccountId || typeof connectedAccountId !== "string" || !connectedAccountId.startsWith("acct_")) {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type} (${payout?.id}): Invalid or missing connected account ID.`);
            break;
          }

          // Strict USD-only validation
          if (!payout.currency || typeof payout.currency !== "string" || payout.currency.trim().toLowerCase() !== "usd") {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type} (${payout.id}): Payout currency must be USD. Received: ${payout.currency}`);
            break;
          }

          // Validate payout.amount as positive safe integer in Stripe's smallest unit (cents) before converting
          if (typeof payout.amount !== "number" || !Number.isSafeInteger(payout.amount) || payout.amount <= 0) {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type} (${payout.id}): Payout amount must be a positive safe integer in cents. Received: ${payout.amount}`);
            break;
          }

          const ALLOWED_STATUSES = new Set(["pending", "in_transit", "paid", "failed", "canceled"]);
          const rawStatus = event.type === "payout.paid"
            ? "paid"
            : event.type === "payout.failed"
              ? "failed"
              : payout.status;

          if (!rawStatus || !ALLOWED_STATUSES.has(rawStatus)) {
            console.warn(`[Stripe Connect Webhook] Rejected ${event.type} (${payout.id}): Unsupported or missing payout status '${rawStatus}'.`);
            break;
          }

          const incomingStatus = rawStatus;
          const payoutAmount = payout.amount / 100;
          const payoutCurrency = "usd";

          // 3. Verify account maps to EXACTLY ONE creator profile (rejects unmapped and ambiguous)
          const creatorId = await getExactlyOneCreatorByStripeAccountId(connectedAccountId);
          if (!creatorId) {
            console.warn(`[Stripe Connect Webhook] Aborting ${event.type} (${payout.id}): Account ${connectedAccountId} could not be safely verified to a single creator profile.`);
            break;
          }

          const arrivalDateIso = payout.arrival_date ? new Date(payout.arrival_date * 1000).toISOString() : null;

          // 4. Concurrency-Safe Atomic Database RPC Call (The ONLY write path)
          // Uses transaction-scoped advisory lock + FOR UPDATE inside Postgres
          const rpcParams = {
            p_stripe_payout_id: payout.id,
            p_connected_account_id: connectedAccountId,
            p_creator_id: creatorId,
            p_amount: payoutAmount,
            p_currency: payoutCurrency,
            p_status: incomingStatus,
            p_arrival_date: arrivalDateIso,
            p_event_created_at: eventTimeIso,
            p_destination_type: payout.type || "bank_account",
            p_destination_bank_name: payout.destination_details?.bank_account?.bank_name || null,
            p_destination_bank_last4: payout.destination_details?.bank_account?.last4 || null,
            p_failure_code: payout.failure_code || null,
            p_failure_message: payout.failure_message || null,
          };

          try {
            const { data: rpcRes, error: rpcErr } = await supabaseAdmin.rpc("record_creator_bank_payout", rpcParams);

            if (rpcErr) {
              // If RPC or table is missing, or query fails, return HTTP 500 so Stripe retries.
              // Never acknowledge a payout event as processed if it was not persisted.
              console.error(`[Stripe Connect Webhook] Database error executing record_creator_bank_payout RPC for ${payout.id}:`, rpcErr.message);
              throw new Error(`Failed to persist creator bank payout atomically: ${rpcErr.message}`);
            }

            if (rpcRes && rpcRes.success === false) {
              console.warn(`[Stripe Connect Webhook] Atomic RPC rejected ${event.type} (${payout.id}): ${rpcRes.error} - ${rpcRes.message}`);
              break;
            }

            console.log(`[Stripe Connect Webhook] Bank payout ${payout.id} recorded via atomic RPC (action: ${rpcRes?.action}, status: ${incomingStatus}).`);
            break;
          } catch (rpcEx) {
            console.error(`[Stripe Connect Webhook] Exception executing record_creator_bank_payout RPC for ${payout.id}:`, rpcEx?.message || rpcEx);
            throw rpcEx;
          }
        }

        default:
          console.log(`Unhandled Stripe event type: ${event.type}`);
      }

      // 3. Mark audit record as successfully processed with claim fencing.
      // Must fail closed if completion cannot be confirmed.
      if (auditId && claimToken) {
        const completionResult = await completeWebhookEventClaim(supabaseAdmin, auditId, claimToken);
        if (!completionResult.success) {
          console.error(`[Stripe Webhook] Audit completion failed for event ${event.id}:`, completionResult.error);
          await releaseWebhookEventClaim(supabaseAdmin, auditId, claimToken);
          return res.status(500).json({ error: "Failed to reliably acknowledge webhook processing." });
        }
      }

      return res.status(200).json({ received: true });

    } catch (err) {
      // 5xx so Stripe retries on its own schedule. Every handler above is
      // idempotent, so a retry is safe.
      console.error(`Error processing Stripe webhook ${event.type} (${event.id}):`, err);
      if (auditId && claimToken) {
        await releaseWebhookEventClaim(supabaseAdmin, auditId, claimToken);
      }
      return res.status(500).json({ error: "Webhook processing failed." });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN
//
// Admin figures are assembled here, with the service role, rather than being
// queried from the browser. That keeps the full payments ledger behind RLS while
// still letting the dashboard show real platform totals.
// ─────────────────────────────────────────────────────────────────────────────

// ADMIN_EMAILS is a bootstrap escape hatch so the first administrator can sign in
// before public.admin_users has any rows. admin_users is the real authority.
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || "admin@arishu.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

// Resolves the caller from Bearer JWT token.
// Responds with 401 when unauthenticated and returns null.
async function requireUser(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
  const token = authHeader.split(" ")[1];
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) {
    res.status(401).json({ error: "Invalid or expired session. Please sign in again." });
    return null;
  }
  return user;
}

// Resolves the caller and confirms they are an administrator.
// Responds and returns null when they are not, so callers can simply bail out.
async function requireAdmin(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "You must be signed in." });
    return null;
  }

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(authHeader.split(" ")[1]);
  if (error || !user) {
    res.status(401).json({ error: "Your session has expired. Please sign in again." });
    return null;
  }

  const { data: adminRow } = await supabaseAdmin
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  const emailAllowed = user.email && ADMIN_EMAILS.has(user.email.toLowerCase());

  if (!adminRow && !emailAllowed) {
    res.status(403).json({ error: "Administrator access required." });
    return null;
  }

  return user;
}

// GET /api/admin/overview — every figure the admin dashboard renders.
app.get("/api/admin/overview", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const [
      { data: campaigns, error: campErr },
      { data: profiles,  error: profErr },
      { data: payments,  error: payErr },
      { data: txns,      error: txnErr },
    ] = await Promise.all([
      supabaseAdmin.from("campaigns")
        .select("id, title, status, goal_amount, raised_amount, backers_count, deadline, created_at, creator_id, review_note")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("profiles")
        .select("id, full_name, email, role, is_subscribed, created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("payments")
        .select("id, campaign_id, creator_id, donor_id, donor_name, donor_country, amount, platform_fee, currency, status, anonymous, created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("payment_transactions")
        .select("id, amount, status, webhook_verified, created_at")
        .order("created_at", { ascending: false }),
    ]);

    if (campErr || profErr || payErr || txnErr) {
      console.error("Admin overview query error:", campErr || profErr || payErr || txnErr);
      return res.status(500).json({ error: "Could not load platform data." });
    }

    const allCampaignsRaw = campaigns || [];
    const allCampaigns    = allCampaignsRaw.filter((c) => c.review_note !== "DELETED_BY_CREATOR");
    const allProfiles     = profiles  || [];
    const allPayments     = payments  || [];
    const allTxns         = txns      || [];

    const nameById = new Map(allProfiles.map((p) => [p.id, p.full_name]));
    const titleById = new Map(allCampaignsRaw.map((c) => [c.id, c.title]));

    // Sum in integer paise so repeated addition cannot drift.
    const sumPaise = (rows) => rows.reduce((acc, r) => acc + Math.round((Number(r.amount) || 0) * 100), 0);
    const toUnits  = (paise) => paise / 100;

    const succeeded = allPayments.filter((p) => p.status === "success");
    const refunded  = allPayments.filter((p) => p.status === "refunded");
    const failed    = allPayments.filter((p) => p.status === "failed");
    const pendingTxns = allTxns.filter((t) => t.status === "pending");
    const capturedTxns = allTxns.filter((t) => t.status === "captured");

    const countBy = (rows, key) =>
      rows.reduce((acc, r) => { const k = r[key] || "Unknown"; acc[k] = (acc[k] || 0) + 1; return acc; }, {});

    // A campaign counts as awaiting review while it has not been put live and has
    // not been closed off — the closest thing to a queue until the approval
    // workflow exists.
    const awaitingReview = allCampaigns.filter(
      (c) => c.status === "Pre-Production" || c.status === "Development"
    );

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recentSucceeded = succeeded.filter((p) => new Date(p.created_at).getTime() >= thirtyDaysAgo);

    // Per-day volume for the last 30 days, for the dashboard chart.
    const dailyMap = {};
    recentSucceeded.forEach((p) => {
      const day = new Date(p.created_at).toISOString().slice(0, 10);
      dailyMap[day] = (dailyMap[day] || 0) + Math.round((Number(p.amount) || 0) * 100);
    });
    const volumeSeries = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      volumeSeries.push({ date: d, total: toUnits(dailyMap[d] || 0) });
    }

    // Contribution totals per user, for the registry table.
    const contributedByUser = {};
    succeeded.forEach((p) => {
      if (!p.donor_id) return;
      contributedByUser[p.donor_id] = (contributedByUser[p.donor_id] || 0) + Math.round((Number(p.amount) || 0) * 100);
    });
    const campaignsByCreator = {};
    allCampaigns.forEach((c) => {
      if (!c.creator_id) return;
      campaignsByCreator[c.creator_id] = (campaignsByCreator[c.creator_id] || 0) + 1;
    });

    return res.status(200).json({
      generatedAt: new Date().toISOString(),
      currency: PLATFORM_CURRENCY,

      stats: {
        campaignsTotal:    allCampaigns.length,
        campaignsByStatus: countBy(allCampaigns, "status"),
        campaignsAwaitingReview: awaitingReview.length,
        campaignsFundingLive: allCampaigns.filter((c) => c.status === "Funding Live").length,

        usersTotal:      allProfiles.length,
        subscribersTotal: allProfiles.filter((p) => p.is_subscribed).length,
        creatorsTotal:   allProfiles.filter((p) => p.role && p.role !== "user").length,
        usersByRole:     countBy(allProfiles, "role"),

        totalRaised:      toUnits(sumPaise(succeeded)),
        totalRaised30d:   toUnits(sumPaise(recentSucceeded)),
        platformFees:     toUnits(succeeded.reduce((a, p) => a + Math.round((Number(p.platform_fee) || 0) * 100), 0)),
        refundedTotal:    toUnits(sumPaise(refunded)),

        paymentsSucceeded: succeeded.length,
        paymentsFailed:    failed.length,
        paymentsRefunded:  refunded.length,

        transactionsTotal:    allTxns.length,
        transactionsPending:  pendingTxns.length,
        transactionsCaptured: capturedTxns.length,
        pendingValue:         toUnits(sumPaise(pendingTxns)),
      },

      volumeSeries,

      // Campaigns that need an admin decision.
      reviewQueue: awaitingReview.slice(0, 12).map((c) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        goalAmount: Number(c.goal_amount) || 0,
        raisedAmount: Number(c.raised_amount) || 0,
        creatorName: nameById.get(c.creator_id) || "Unknown creator",
        createdAt: c.created_at,
        deadline: c.deadline,
      })),

      // All campaigns, for the monitoring table.
      campaigns: allCampaigns.slice(0, 100).map((c) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        goalAmount: Number(c.goal_amount) || 0,
        raisedAmount: Number(c.raised_amount) || 0,
        backersCount: Number(c.backers_count) || 0,
        creatorName: nameById.get(c.creator_id) || "Unknown creator",
        deadline: c.deadline,
        createdAt: c.created_at,
      })),

      users: allProfiles.slice(0, 100).map((p) => ({
        id: p.id,
        fullName: p.full_name,
        email: p.email,
        role: p.role,
        isSubscribed: !!p.is_subscribed,
        campaignCount: campaignsByCreator[p.id] || 0,
        contributedTotal: toUnits(contributedByUser[p.id] || 0),
        createdAt: p.created_at,
      })),

      recentPayments: allPayments.slice(0, 15).map((p) => ({
        id: p.id,
        donorName: p.anonymous ? "Anonymous" : (p.donor_name || "Anonymous"),
        amount: Number(p.amount) || 0,
        status: p.status,
        country: p.donor_country || null,
        campaignTitle: titleById.get(p.campaign_id) || "(campaign removed)",
        createdAt: p.created_at,
      })),
    });

  } catch (err) {
    console.error("Unexpected error in /api/admin/overview:", err);
    return res.status(500).json({ error: "Could not load platform data." });
  }
});

// GET /api/admin/me — lets the dashboard decide whether to render at all.
app.get("/api/admin/me", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.status(200).json({ isAdmin: true, email: admin.email });
});

// GET /api/admin/review-queue — campaigns waiting on a decision.
app.get("/api/admin/review-queue", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const { data, error } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, description, status, goal_amount, project_type, genre, location, created_at, submitted_at, creator_id, profiles:creator_id ( full_name, email, role )")
      .in("status", ["Submitted", "Under Review"])
      .order("submitted_at", { ascending: true, nullsFirst: false });

    if (error) throw error;
    return res.status(200).json({ campaigns: data || [] });
  } catch (err) {
    console.error("Review queue failed:", err.message);
    return res.status(500).json({ error: "Could not load the review queue." });
  }
});

// POST /api/admin/campaigns/:id/review — record a review decision.
// Body: { status, note }
//
// This is the only path that can move a campaign into a review status. The
// database enforces the same rule (migration 0005), so a bug here cannot let a
// creator approve their own work.
app.post("/api/admin/campaigns/:id/review", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const campaignId = req.params.id;
  const { status, note } = req.body || {};

  if (!REVIEW_STATUSES.has(status)) {
    return res.status(400).json({
      error: `status must be one of: ${[...REVIEW_STATUSES].join(", ")}`,
    });
  }
  if (status === "Rejected" && (!note || !String(note).trim())) {
    return res.status(400).json({ error: "A rejection needs a reason the creator can read." });
  }

  try {
    const { data: campaign, error: loadErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, creator_id, status, title")
      .eq("id", campaignId)
      .maybeSingle();

    if (loadErr) throw loadErr;
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });

    // The rule from the brief, checked explicitly so the error is readable.
    if (campaign.creator_id === admin.id) {
      return res.status(403).json({
        error: "You cannot review your own campaign. Ask another admin to decide.",
      });
    }

    const { error: updateErr } = await supabaseAdmin
      .from("campaigns")
      .update({
        status,
        reviewed_at: new Date().toISOString(),
        reviewed_by: admin.id,
        review_note: note ? String(note).trim() : null,
      })
      .eq("id", campaignId);

    if (updateErr) throw updateErr;

    // Automatically ensure authoritative settlement record exists if campaign is closed
    if (status === "Closed" || status === "Completed") {
      try {
        const settlement = await ensureCampaignSettlementRecord(campaignId);
        console.log(`[Admin Review] Authoritative settlement record ensured for closed campaign ${campaignId}: ${settlement?.id}`);
      } catch (settleErr) {
        console.error(`[Admin Review] Failed to ensure settlement record for campaign ${campaignId}:`, settleErr?.message);
      }
    }

    const { error: auditErr } = await supabaseAdmin.from("campaign_reviews").insert({
      campaign_id: campaignId,
      reviewer_id: admin.id,
      from_status: campaign.status,
      to_status:   status,
      note:        note ? String(note).trim() : null,
    });
    if (auditErr) console.warn("Review audit row not written:", auditErr.message);

    console.log(`Campaign ${campaignId} "${campaign.title}": ${campaign.status} → ${status} by ${admin.email}`);
    return res.status(200).json({ success: true, status });
  } catch (err) {
    console.error("Review decision failed:", err.message);
    return res.status(500).json({ error: "Could not record the review decision." });
  }
});

// POST /api/admin/reconcile-payments — settle transactions stranded at "pending".
// Asks Stripe what actually happened to each stale session: anything genuinely
// paid gets credited (recovering donations a missed webhook lost), everything
// else is closed out. Runs automatically in the background too; this endpoint is
// for clearing a known backlog on demand.
app.post("/api/admin/reconcile-payments", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (!stripe) {
    return res.status(503).json({ error: "Payment gateway not configured." });
  }

  try {
    const result = await reapStalePendingTransactions();
    return res.status(200).json({
      success: true,
      settled: result.reaped,
      recovered: result.recovered,
      message: `${result.reaped} transaction(s) settled, ${result.recovered} recovered as paid.`,
    });
  } catch (err) {
    console.error("Reconcile failed:", err);
    return res.status(500).json({ error: "Reconciliation failed." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CAMPAIGN PAYOUTS & ACCUMULATED COMMISSION
//
// The 1% platform commission is computed on the total accumulated gross raised
// when the creator requests a withdrawal, rather than per individual donation.
// ─────────────────────────────────────────────────────────────────────────────

// ── Standard USD Payout & Fee Calculation Helper ─────────────────────────────
// Under Standard USD Accounting:
//   - All amounts are computed in USD.
//   - Arishu 1% platform commission is computed on the total accumulated USD gross.
//   - Stripe processing fees are tracked and accounted in USD on a separate ledger.
//   - The creator's gross payable amount is accounted in USD ($40,000 - $400 = $39,600).
//   - Payout disbursement is denominated in USD.
function calculateCampaignFees(grossAmount, transactions = []) {
  const grossCents = Math.round(Number(grossAmount || 0) * 100);
  const grossUsd = grossCents / 100;

  let domesticGross = 0;
  let intlGross = 0;

  if (Array.isArray(transactions) && transactions.length > 0) {
    for (const txn of transactions) {
      // Use USD accounting amount for every contribution
      const amtUsd = Number(txn.accounting_amount != null ? txn.accounting_amount : txn.amount) || 0;
      const country = (txn.donor_country || "").toUpperCase().trim();

      if (!country || country === "US") {
        domesticGross += amtUsd;
      } else {
        intlGross += amtUsd;
      }
    }
  } else {
    domesticGross = grossUsd;
  }

  // Stripe processing fee calculation in USD (tracked on separate ledger)
  const domesticFeeCents = Math.round(domesticGross * 100 * 0.02);
  const intlFeeCents = Math.round(intlGross * 100 * 0.03);
  const totalGatewayCents = domesticFeeCents + intlFeeCents;

  // Arishu 1% Platform Commission is calculated on accumulated funds in USD
  const platformCommissionCents = Math.round(grossCents * 0.01);

  // APPROVED BUSINESS RULE:
  // Gross Raised = $40,000 USD
  // Arishu 1% Platform Commission = $400 USD
  // Creator Gross Payable = $39,600 USD
  // Stripe processing fees are tracked separately on an informational ledger and MUST NOT
  // be deducted from creator payable unless an explicit fee-bearer policy is approved later.
  const creatorGrossPayableCents = Math.max(0, grossCents - platformCommissionCents);
  const netPayoutCents = creatorGrossPayableCents;

  return {
    grossAmount: grossUsd,
    accountingCurrency: PLATFORM_ACCOUNTING_CURRENCY,
    platformCommissionRate: 1.0,
    platformCommissionAmount: platformCommissionCents / 100,
    creatorGrossPayable: creatorGrossPayableCents / 100,
    gatewayProcessingFees: totalGatewayCents / 100,
    netPayoutAmount: netPayoutCents / 100,
    feeBreakdown: {
      model: "Standard USD Accounting (Gross USD - 1% Arishu Commission; Stripe processing fees tracked on separate ledger)",
      rate_schedule: {
        domestic_card: "2.0%",
        international_card: "3.0%",
      },
      itemized: [
        {
          type: "Domestic US card payments",
          rate: "2.0%",
          gross: Math.round(domesticGross * 100) / 100,
          fee: domesticFeeCents / 100,
        },
        ...(intlGross > 0 ? [{
          type: "International-issued card payments",
          rate: "3.0%",
          gross: Math.round(intlGross * 100) / 100,
          fee: intlFeeCents / 100,
        }] : []),
      ],
      total_gateway_fees: totalGatewayCents / 100,
      platform_commission_rate: "1.0%",
      platform_commission_amount: platformCommissionCents / 100,
      creator_gross_payable: creatorGrossPayableCents / 100,
      gross_amount: grossUsd,
      net_payout_amount: netPayoutCents / 100,
      currency: "USD",
      fee_bearer_policy: "Separate ledger: Stripe gateway fees are tracked for platform reporting and not deducted from creator gross payable.",
    },
  };
}

async function handleConnectAccountUpdated(account) {
  if (!account || !account.id) return;

  const statusResult = calculateConnectAccountStatus(account);
  const {
    onboardingStatus,
    chargesEnabled,
    payoutsEnabled,
    detailsSubmitted,
    requirementsDue,
  } = statusResult;

  const creatorId = await getUserIdByStripeAccountId(account.id);

  if (creatorId) {
    try {
      await supabaseAdmin
        .from("profiles")
        .update({
          stripe_onboarding_status: onboardingStatus,
          stripe_charges_enabled: chargesEnabled,
          stripe_payouts_enabled: payoutsEnabled,
          stripe_details_submitted: detailsSubmitted,
          stripe_requirements_due: requirementsDue,
          stripe_account_updated_at: new Date().toISOString(),
        })
        .eq("id", creatorId);
    } catch (profErr) {
      console.warn(`[Stripe Connect Webhook] Profile update error for ${creatorId}:`, profErr?.message);
    }

    console.log(`[Stripe Connect Webhook] Account ${account.id} synced for user ${creatorId}: status=${onboardingStatus}, payoutsEnabled=${payoutsEnabled}, detailsSubmitted=${detailsSubmitted}`);

    if (payoutsEnabled) {
      try {
        await processPendingSettlementsForCreator(creatorId);
      } catch (autoErr) {
        console.error(`[Stripe Connect Webhook] Error triggering pending settlements for ${account.id}:`, autoErr.message);
      }
    }
  } else {
    // Attempt fallback update directly by stripe_account_id
    try {
      await supabaseAdmin
        .from("profiles")
        .update({
          stripe_onboarding_status: onboardingStatus,
          stripe_charges_enabled: chargesEnabled,
          stripe_payouts_enabled: payoutsEnabled,
          stripe_details_submitted: detailsSubmitted,
          stripe_requirements_due: requirementsDue,
          stripe_account_updated_at: new Date().toISOString(),
        })
        .eq("stripe_account_id", account.id);
    } catch (unmappedErr) {
      // ignore
    }
    console.log(`[Stripe Connect Webhook] Account ${account.id} status=${onboardingStatus} (unmapped creator)`);
  }
}

function generateInvoiceNumber(campaignId) {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  const prefix = (campaignId || "").slice(0, 4).toUpperCase();
  return `INV-${dateStr}-${prefix || "ARSH"}-${rand}`;
}

/**
 * Verifies that a campaign has authentic Stripe-backed funding records in payment_transactions
 * before allowing any platform balance transfer.
 *
 * Rules:
 * 1. Checks payment_transactions for campaign_id.
 * 2. Status must be in ['captured', 'success'].
 * 3. stripe_charge_id or stripe_payment_intent_id must be non-null.
 * 4. Sums the captured amounts (in USD accounting terms).
 * 5. Requires verified USD funding >= settlement gross_amount (with $0.01 tolerance).
 *
 * Prevents:
 * - Draining platform pool funds for mock/seeded campaigns.
 * - Processing legacy campaigns (like Intersteallar) that had no real Stripe checkout charges.
 * - Cross-campaign fund contamination (paying Creator A using donor funds from Creator B's live campaign).
 */
async function verifyCampaignStripeFunding(campaignId, requiredGrossAmount) {
  if (!campaignId) {
    return { verified: false, verifiedAmount: 0, reason: "Missing campaignId" };
  }

  try {
    const { data: txns, error } = await supabaseAdmin
      .from("payment_transactions")
      .select("id, amount, currency, accounting_amount, accounting_currency, status, stripe_charge_id, stripe_payment_intent_id")
      .eq("campaign_id", campaignId)
      .in("status", ["captured", "success"]);

    if (error) {
      return { verified: false, verifiedAmount: 0, reason: `Database error querying transactions: ${error.message}` };
    }

    if (!txns || txns.length === 0) {
      return {
        verified: false,
        verifiedAmount: 0,
        requiredAmount: requiredGrossAmount,
        reason: "No captured payment transactions found for this campaign.",
      };
    }

    // Filter strictly for transactions backed by real Stripe charges or PaymentIntents
    const backedTxns = txns.filter(t => t.stripe_charge_id || t.stripe_payment_intent_id);
    if (backedTxns.length === 0) {
      return {
        verified: false,
        verifiedAmount: 0,
        requiredAmount: requiredGrossAmount,
        reason: "Transactions exist but none have verified Stripe charge or payment intent IDs.",
      };
    }

    // Calculate verified USD amount
    const verifiedAmount = backedTxns.reduce((sum, t) => {
      const val = Number(t.accounting_amount || t.amount || 0);
      return sum + (isNaN(val) ? 0 : val);
    }, 0);

    const required = Number(requiredGrossAmount || 0);

    if (required > 0 && verifiedAmount < (required - 0.01)) {
      return {
        verified: false,
        verifiedAmount,
        requiredAmount: required,
        reason: `Verified Stripe funding ($${verifiedAmount.toFixed(2)}) is less than campaign gross amount ($${required.toFixed(2)}).`,
      };
    }

    return {
      verified: true,
      verifiedAmount,
      requiredAmount: required,
      transactionsCount: backedTxns.length,
      backedTxnIds: backedTxns.map(t => t.id),
    };
  } catch (err) {
    return { verified: false, verifiedAmount: 0, reason: `Verification exception: ${err.message}` };
  }
}

/**
 * Automatically calculates and ensures an authoritative settlement record exists
 * in `campaign_payouts` for a given campaign.
 *
 * Guaranteed Business Invariants:
 * - Authoritative USD calculation ($ gross - 1% Arishu fee = net payable)
 * - Informational Stripe fees recorded on separate ledger; NOT deducted
 * - Status defaults to 'pending' (Pending Disbursement) until admin marks Paid
 * - Idempotent: returns existing payout record without duplicate entries
 * - Zero automatic money transfers or Stripe Connect
 *
 * @param {string} campaignId
 * @returns {Promise<Object>} Authoritative payout record
 */
async function ensureCampaignSettlementRecord(campaignId) {
  // 1. Fetch campaign details
  const { data: campaign, error: campErr } = await supabaseAdmin
    .from("campaigns")
    .select("id, title, creator_id, status, raised_amount, deadline, backers_count")
    .eq("id", campaignId)
    .maybeSingle();

  if (campErr) throw campErr;
  if (!campaign) throw new Error(`Campaign ${campaignId} not found.`);

  // 2. Check if settlement already exists
  const { data: existingPayout, error: pErr } = await supabaseAdmin
    .from("campaign_payouts")
    .select("*, campaigns:campaign_id ( title, id, raised_amount, backers_count ), profiles:creator_id ( full_name, email )")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (pErr) throw pErr;
  if (existingPayout) {
    return existingPayout;
  }

  // 3. Fetch creator bank details if available
  const { data: bankDetails } = await supabaseAdmin
    .from("actor_payout_details")
    .select("*")
    .eq("profile_id", campaign.creator_id)
    .maybeSingle();

  // 4. Fetch confirmed payment transactions to compute informational Stripe fees
  const { data: txns } = await supabaseAdmin
    .from("payment_transactions")
    .select("amount, currency, accounting_amount, accounting_currency, donor_country, status")
    .eq("campaign_id", campaign.id)
    .in("status", ["captured", "success"]);

  const grossAmount = Number(campaign.raised_amount) || 0;
  const fees = calculateCampaignFees(grossAmount, txns || []);
  const invoiceNumber = generateInvoiceNumber(campaign.id);
  const disbursementCurrency = "USD";

  // 5. Insert authoritative settlement record with status 'pending' (Pending Disbursement)
  const { data: newPayout, error: insertErr } = await supabaseAdmin
    .from("campaign_payouts")
    .insert({
      campaign_id: campaign.id,
      creator_id: campaign.creator_id,
      gross_amount: fees.grossAmount,
      platform_commission_rate: fees.platformCommissionRate,
      platform_commission_amount: fees.platformCommissionAmount,
      gateway_processing_fees: fees.gatewayProcessingFees,
      net_payout_amount: fees.netPayoutAmount,
      invoice_number: invoiceNumber,
      fee_breakdown: fees.feeBreakdown,
      currency: PLATFORM_ACCOUNTING_CURRENCY, // "USD"
      disbursement_currency: disbursementCurrency,
      payout_bank_name: bankDetails?.bank_name || "On File / Direct Remittance",
      payout_account_holder: bankDetails?.account_holder_name || "Creator",
      payout_account_number: bankDetails?.account_number || "••••",
      payout_sort_code: bankDetails?.sort_code || null,
      payout_ifsc_code: bankDetails?.ifsc_code || null,
      payout_country_code: bankDetails?.country_code || "US",
      status: "pending", // Pending Disbursement
      requested_at: new Date().toISOString(),
    })
    .select("*, campaigns:campaign_id ( title, id, raised_amount, backers_count ), profiles:creator_id ( full_name, email )")
    .single();

  if (insertErr) {
    // Handle concurrent execution race gracefully by re-reading existing row
    const { data: retryExisting } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*, campaigns:campaign_id ( title, id, raised_amount, backers_count ), profiles:creator_id ( full_name, email )")
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (retryExisting) return retryExisting;
    throw insertErr;
  }

  console.log(`[Settlement Engine] Auto-initialized settlement invoice for campaign "${campaign.title}" (${campaign.id}) | Gross: $${fees.grossAmount} USD | 1% Arishu Fee: $${fees.platformCommissionAmount} | Net Payable: $${fees.netPayoutAmount} USD | Status: Pending Disbursement | Invoice: ${invoiceNumber}`);

  return newPayout;
}

/**
 * Scans for any pending settlements on closed campaigns for a creator who has now enabled payouts,
 * and executes their automated Stripe transfers with controlled backoff.
 */
async function processPendingSettlementsForCreator(creatorId, options = {}) {
  if (!creatorId) return;

  try {
    const { data: pendingSettlements, error } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*, campaigns:campaign_id ( title, id, status, review_note )")
      .eq("creator_id", creatorId)
      .eq("status", "pending")
      .is("stripe_transfer_id", null);

    if (error) {
      console.warn(`[Connect Auto-Disburse] Could not query pending settlements for creator ${creatorId}:`, error.message);
      return;
    }

    if (!pendingSettlements || pendingSettlements.length === 0) {
      return;
    }

    console.log(`[Connect Auto-Disburse] Found ${pendingSettlements.length} pending settlement(s) for creator ${creatorId}. Executing automated transfers...`);

    const now = Date.now();
    const MIN_RETRY_INTERVAL_MS = 60 * 1000; // 60-second backoff for repeated creator dashboard status checks

    for (const settlement of pendingSettlements) {
      // Exclude soft-archived / deleted campaigns
      if (settlement.campaigns?.review_note === "DELETED_BY_CREATOR") {
        console.warn(`[Connect Auto-Disburse] Skipping archived settlement ${settlement.id} ("${settlement.campaigns?.title}")`);
        continue;
      }

      if (settlement.campaigns?.status === "Closed" || settlement.campaigns?.status === "Completed") {
        // Guard against unbacked settlements before disbursing
        const fundingCheck = await verifyCampaignStripeFunding(settlement.campaign_id, settlement.gross_amount);
        if (!fundingCheck.verified) {
          console.warn(`[Connect Auto-Disburse] Skipping unbacked settlement ${settlement.id}: ${fundingCheck.reason}`);
          continue;
        }

        // Throttled backoff on repeated dashboard visits to avoid spamming Stripe API
        if (!options.force && settlement.stripe_transfer_status === "failed" && settlement.updated_at) {
          const lastAttempt = new Date(settlement.updated_at).getTime();
          if (now - lastAttempt < MIN_RETRY_INTERVAL_MS) {
            continue;
          }
        }
        await executeAutomatedStripePayout(settlement, creatorId, settlement.campaigns?.title);
      }
    }
  } catch (err) {
    console.error(`[Connect Auto-Disburse] Error processing pending settlements for creator ${creatorId}:`, err.message);
  }
}

/**
 * Controlled retry engine for pending campaign settlements across all eligible closed campaigns.
 * Designed to safely recover from insufficient balance or transient Stripe errors.
 *
 * Rules:
 * - Only settlements with status='pending' and stripe_transfer_id=null.
 * - Never retries settlements that are 'in_transit' or 'paid'.
 * - Backoff: skips settlements whose last attempt (updated_at) was < 2 minutes ago unless force=true.
 * - Handles stale locks: if stripe_transfer_status='transferring' for > 15 minutes without transfer ID, allows retry.
 * - Preserves atomic locks and idempotency keys.
 */
async function retryPendingCampaignSettlements(options = {}) {
  const { force = false, limit = 25 } = options;

  try {
    const { data: pendingSettlements, error } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*, campaigns:campaign_id ( title, id, status, review_note )")
      .eq("status", "pending")
      .is("stripe_transfer_id", null)
      .order("updated_at", { ascending: true })
      .limit(limit);

    if (error) {
      console.warn("[Settlement Retry Engine] Could not query pending settlements:", error.message);
      return { processed: 0, error: error.message };
    }

    if (!pendingSettlements || pendingSettlements.length === 0) {
      return { processed: 0, eligible: 0 };
    }

    const now = Date.now();
    const MIN_RETRY_INTERVAL_MS = 2 * 60 * 1000; // 2-minute backoff between automated attempts
    const STALE_LOCK_MS = 15 * 60 * 1000; // 15-minute stale lock timeout

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const settlement of pendingSettlements) {
      // Exclude soft-archived / deleted campaigns
      if (settlement.campaigns?.review_note === "DELETED_BY_CREATOR") {
        console.warn(`[Settlement Retry Engine] Skipping archived settlement ${settlement.id} ("${settlement.campaigns?.title}")`);
        skippedCount++;
        continue;
      }

      const isClosed = settlement.campaigns?.status === "Closed" || settlement.campaigns?.status === "Completed";
      if (!isClosed) {
        skippedCount++;
        continue;
      }

      // Check backoff if recently failed
      if (!force && settlement.stripe_transfer_status === "failed" && settlement.updated_at) {
        const lastAttempt = new Date(settlement.updated_at).getTime();
        if (now - lastAttempt < MIN_RETRY_INTERVAL_MS) {
          skippedCount++;
          continue;
        }
      }

      // Check active transfer lock
      if (settlement.stripe_transfer_status === "transferring" && settlement.updated_at) {
        const lockAge = now - new Date(settlement.updated_at).getTime();
        if (lockAge < STALE_LOCK_MS && !force) {
          skippedCount++;
          continue;
        }
      }

      // Guard against unbacked settlements in general retry sweep (protects Intersteallar and mock test campaigns)
      const fundingCheck = await verifyCampaignStripeFunding(settlement.campaign_id, settlement.gross_amount);
      if (!fundingCheck.verified) {
        console.warn(`[Settlement Retry Engine] Skipping settlement ${settlement.id} ("${settlement.campaigns?.title}"): ${fundingCheck.reason}`);
        skippedCount++;
        continue;
      }

      processedCount++;
      const res = await executeAutomatedStripePayout(settlement, settlement.creator_id, settlement.campaigns?.title);
      if (res && res.stripe_transfer_id) {
        succeededCount++;
      } else {
        failedCount++;
      }
    }

    console.log(`[Settlement Retry Engine] Sweep finished: ${processedCount} processed (${succeededCount} transferred, ${failedCount} failed, ${skippedCount} skipped).`);
    return {
      processed: processedCount,
      succeeded: succeededCount,
      failed: failedCount,
      skipped: skippedCount,
      totalFound: pendingSettlements.length,
    };
  } catch (err) {
    console.error("[Settlement Retry Engine] Error during sweep:", err.message);
    return { processed: 0, error: err.message };
  }
}

/**
 * Automatically disburses net payout to creator's Stripe Standard connected account
 * if connected and payouts are enabled.
 *
 * Distinguishes between:
 * - Stripe Transfer (Platform balance -> Creator Stripe balance): status = 'in_transit'
 * - Bank Payout (Creator Stripe balance -> Creator Bank): status = 'paid' (tracked via payout.paid webhook)
 */
async function executeAutomatedStripePayout(settlement, creatorId, campaignTitle) {
  if (!stripe || !settlement) return settlement;

  // 1. Strict Idempotency & State Guard:
  // If already transferred, in_transit, or paid, or if stripe_transfer_id exists, do nothing.
  if (settlement.stripe_transfer_id || settlement.status === "in_transit" || settlement.status === "paid") {
    return settlement;
  }

  // Guard against soft-archived campaigns
  if (settlement.campaigns?.review_note === "DELETED_BY_CREATOR") {
    console.warn(`[Automated Payout] Transfer blocked: campaign is soft-archived for settlement ${settlement.id}`);
    return settlement;
  }

  const creatorPayable = Number(settlement.net_payout_amount) || 0;
  if (creatorPayable <= 0) return settlement;

  try {
    // Verify parent campaign review_note from database
    if (settlement.campaign_id) {
      const { data: parentCamp } = await supabaseAdmin
        .from("campaigns")
        .select("review_note")
        .eq("id", settlement.campaign_id)
        .maybeSingle();
      if (parentCamp?.review_note === "DELETED_BY_CREATOR") {
        console.warn(`[Automated Payout] Transfer blocked: parent campaign is soft-archived for settlement ${settlement.id}`);
        return settlement;
      }
    }

    // 2. Fetch latest live settlement state from DB to prevent concurrent races
    const { data: currentPayout } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*")
      .eq("id", settlement.id)
      .maybeSingle();

    if (!currentPayout || currentPayout.stripe_transfer_id || currentPayout.status === "in_transit" || currentPayout.status === "paid") {
      console.log(`[Automated Payout] Settlement ${settlement.id} already processed or transferred.`);
      return currentPayout || settlement;
    }

    // Guard against active concurrent transfer unless stale (> 15 minutes)
    if (currentPayout.stripe_transfer_status === "transferring") {
      const lockAge = Date.now() - new Date(currentPayout.updated_at || 0).getTime();
      const STALE_LOCK_MS = 15 * 60 * 1000;
      if (lockAge < STALE_LOCK_MS) {
        console.log(`[Automated Payout] Settlement ${settlement.id} is currently transferring in another process.`);
        return currentPayout || settlement;
      }
      console.log(`[Automated Payout] Overriding stale transferring lock on settlement ${settlement.id} (age: ${Math.round(lockAge / 1000)}s)`);
    }

    const stripeAccountId = await getCreatorStripeAccountId(creatorId);
    if (!stripeAccountId) {
      console.log(`[Automated Payout] Creator ${creatorId} has no Stripe account connected yet. Settlement remains pending.`);
      return settlement;
    }

    let liveAccount = null;
    try {
      liveAccount = await stripe.accounts.retrieve(stripeAccountId);
    } catch (acctErr) {
      console.warn(`[Automated Payout] Could not retrieve Stripe account ${stripeAccountId}:`, acctErr.message);
      return settlement;
    }

    if (!liveAccount.payouts_enabled) {
      console.log(`[Automated Payout] Creator ${creatorId} Stripe account ${stripeAccountId} payouts not yet enabled. Settlement remains pending.`);
      return settlement;
    }

    // Guard against settlements without verified Stripe funding before creating transfer
    const fundingCheck = await verifyCampaignStripeFunding(settlement.campaign_id, settlement.gross_amount);
    if (!fundingCheck.verified) {
      console.warn(`[Automated Payout] Transfer blocked for settlement ${settlement.id}: ${fundingCheck.reason}`);
      const blockedNotes = `Transfer blocked: Missing verified Stripe-backed funding (${fundingCheck.reason}). Platform pooled balance will not be allocated.`;
      const { data: updatedPayout } = await supabaseAdmin
        .from("campaign_payouts")
        .update({
          stripe_transfer_status: "failed",
          stripe_transfer_error: blockedNotes,
          admin_notes: blockedNotes,
          updated_at: new Date().toISOString(),
        })
        .eq("id", settlement.id)
        .is("stripe_transfer_id", null)
        .select()
        .maybeSingle();

      return updatedPayout || {
        ...settlement,
        stripe_transfer_status: "failed",
        stripe_transfer_error: blockedNotes,
      };
    }

    // 3. Mark in-flight transfer state atomically to block duplicate executions
    const { data: locked } = await supabaseAdmin
      .from("campaign_payouts")
      .update({
        stripe_transfer_status: "transferring",
        updated_at: new Date().toISOString(),
        admin_notes: `Initiating automated Stripe Connect transfer to ${stripeAccountId}...`,
      })
      .eq("id", settlement.id)
      .is("stripe_transfer_id", null)
      .select()
      .maybeSingle();

    if (!locked) {
      console.log(`[Automated Payout] Settlement ${settlement.id} was locked by another process.`);
      return currentPayout || settlement;
    }

    const creatorProfile = { stripe_account_id: stripeAccountId };

    const amountInCents = Math.round(creatorPayable * 100);

    console.log(`[Automated Payout] Initiating automated Stripe transfer of $${creatorPayable} USD to ${creatorProfile.stripe_account_id}...`);
    
    // 4. Execute Stripe Transfer with guaranteed Idempotency Key (Strictly USD only)
    const transfer = await stripe.transfers.create({
      amount: amountInCents,
      currency: "usd",
      destination: creatorProfile.stripe_account_id,
      description: `Arishu Films Transfer: "${campaignTitle || 'Campaign'}"`,
      metadata: {
        campaignId: settlement.campaign_id,
        settlementId: settlement.id,
        creatorId: creatorId,
        netPayout: String(creatorPayable),
        platformCommission: String(settlement.platform_commission_amount || 0),
      },
    }, {
      idempotencyKey: `transfer_settlement_${settlement.id}`,
    });

    // 5. Update settlement to "in_transit" (funds in creator's Stripe balance, awaiting bank payout)
    const updatePayload = {
      status: "in_transit",
      // paid_at is deliberately NOT set here. This transfer moves funds from the
      // platform balance into the creator's Stripe balance; the creator's bank
      // has not been credited yet. Stamping it now made every settlement report
      // a "paid" time that was really the moment the transfer started, and the
      // payout.paid webhook never corrected it — so the figure was wrong for the
      // whole life of the record. It is set when Stripe confirms the bank payout.
      // The transfer's own timestamp remains available from Stripe via
      // stripe_transfer_id.
      bank_transfer_reference: `Stripe Transfer ${transfer.id}`,
      admin_notes: `Transferred $${creatorPayable} USD to creator's Stripe account (${stripeAccountId}) via transfer ${transfer.id}. 1% platform fee of $${settlement.platform_commission_amount} retained. Stripe will disburse to creator's bank on regular payout schedule.`,
      updated_at: new Date().toISOString(),
    };

    let updatedPayout = null;
    const { data: fullUpd, error: updErr } = await supabaseAdmin
      .from("campaign_payouts")
      .update({
        ...updatePayload,
        stripe_transfer_id: transfer.id,
        stripe_transfer_status: "transferred",
        stripe_transfer_error: null,
      })
      .eq("id", settlement.id)
      .select()
      .maybeSingle();

    if (updErr && isMissingColumnError(updErr)) {
      const { data: fallbackUpd } = await supabaseAdmin
        .from("campaign_payouts")
        .update(updatePayload)
        .eq("id", settlement.id)
        .select()
        .maybeSingle();
      updatedPayout = fallbackUpd;
    } else {
      updatedPayout = fullUpd;
    }

    console.log(`[Automated Payout] Successfully transferred $${creatorPayable} USD to ${stripeAccountId}. Transfer ID: ${transfer.id}`);
    return updatedPayout || settlement;
  } catch (err) {
    console.error(`[Automated Payout] Transfer failed for settlement ${settlement.id}:`, err.message);
    const { data: updatedPayout } = await supabaseAdmin
      .from("campaign_payouts")
      .update({
        status: "pending", // Keep pending so it can be retried once resolved
        stripe_transfer_status: "failed",
        stripe_transfer_error: err.message,
        updated_at: new Date().toISOString(),
        admin_notes: `Automated Stripe transfer attempted and failed: ${err.message} (will retry automatically)`,
      })
      .eq("id", settlement.id)
      .select()
      .maybeSingle();
    return updatedPayout || settlement;
  }
}

// POST /api/creator/campaigns/:id/request-payout — DEPRECATED (Section 12: Security)
// Platform owner/admin initiates and executes settlements. Creators do NOT request payouts.
app.post("/api/creator/campaigns/:id/request-payout", async (req, res) => {
  return res.status(410).json({
    error: "Creator payout requests are deprecated. Settlements are automatically generated upon campaign closure and processed via Stripe Connect.",
    deprecated: true,
  });
});

// POST /api/creator/campaigns/:id/publish — Creator publishes their campaign live
// Authorization: authenticated creator + campaign.creator_id === user.id
app.post("/api/creator/campaigns/:id/publish", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;

  try {
    const { data: campaign, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .maybeSingle();

    if (campErr) throw campErr;
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });

    if (campaign.creator_id !== user.id) {
      return res.status(403).json({ error: "Unauthorized: You can only publish your own campaigns." });
    }

    if (campaign.status === "Closed") {
      return res.status(400).json({ error: "Cannot publish a closed campaign." });
    }

    // Validation
    if (!campaign.title || !campaign.title.trim()) {
      return res.status(400).json({ error: "Campaign title is required before publishing." });
    }
    if (!campaign.goal_amount || Number(campaign.goal_amount) <= 0) {
      return res.status(400).json({ error: "A valid goal amount is required before publishing." });
    }

    // Identity verification, checked here because this is the moment a campaign
    // becomes able to take money. The browser blocks campaign creation on the
    // same requirement, but campaigns are written client-side through PostgREST,
    // so that check is a courtesy — this one is the rule.
    //
    // Deliberately read from Stripe rather than profiles.stripe_payouts_enabled:
    // that column is a cache, and it has been observed out of step with Stripe
    // by several days. Blocking a verified creator because of a stale flag would
    // be a worse failure than the one this guard prevents.
    if (stripe) {
      const stripeAccountId = await getCreatorStripeAccountId(user.id);
      let payoutsEnabled = false;
      if (stripeAccountId) {
        try {
          const account = await stripe.accounts.retrieve(stripeAccountId);
          payoutsEnabled = Boolean(account.payouts_enabled && account.charges_enabled);
        } catch (acctErr) {
          console.warn(`[Publish] Could not read Stripe account for ${user.id}:`, acctErr.message);
          // Stripe being unreachable is our problem, not the creator's. Publishing
          // is allowed through; money still cannot leave without a live check at
          // transfer time.
          payoutsEnabled = true;
        }
      }
      if (!payoutsEnabled) {
        return res.status(403).json({
          error:
            "Finish Stripe verification before publishing a campaign. A live campaign can receive money from backers, so Stripe has to confirm your identity first — it takes a few minutes and is handled entirely by Stripe.",
          verificationRequired: true,
        });
      }
    }

    // Transition to Funding Live via service_role
    const { data: updatedCamp, error: updateErr } = await supabaseAdmin
      .from("campaigns")
      .update({
        status: "Funding Live",
      })
      .eq("id", campaign.id)
      .eq("creator_id", user.id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    console.log(`[Campaign Engine] Creator ${user.id} published campaign "${updatedCamp.title}" (${updatedCamp.id}) to Funding Live.`);

    return res.status(200).json({
      success: true,
      message: "Campaign is now Funding Live!",
      campaign: updatedCamp,
    });
  } catch (err) {
    console.error("Error publishing campaign:", err);
    return res.status(500).json({ error: "Could not publish the campaign. Please try again." });
  }
});

// POST /api/creator/campaigns/:id/close — Creator closes their own campaign
// Authorization: authenticated creator + campaign.creator_id === user.id
app.post("/api/creator/campaigns/:id/close", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;

  try {
    const { data: campaign, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("*, profiles:creator_id ( full_name, email )")
      .eq("id", campaignId)
      .maybeSingle();

    if (campErr) throw campErr;
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });

    if (campaign.creator_id !== user.id) {
      return res.status(403).json({ error: "Unauthorized: You can only close your own campaigns." });
    }

    if (campaign.review_note === "DELETED_BY_CREATOR") {
      return res.status(400).json({ error: "Archived campaigns cannot be closed or processed." });
    }

    if (campaign.status === "Closed") {
      let settlement = await ensureCampaignSettlementRecord(campaign.id);
      settlement = await executeAutomatedStripePayout(settlement, campaign.creator_id, campaign.title);
      return res.status(200).json({
        success: true,
        message: "Campaign is already closed.",
        campaign,
        settlement,
      });
    }

    // 1. Transition campaign to Closed
    let updatedCamp = campaign;
    const { data: closedCamp, error: updateErr } = await supabaseAdmin
      .from("campaigns")
      .update({
        status: "Closed",
        deadline: new Date().toISOString(),
      })
      .eq("id", campaign.id)
      .eq("creator_id", user.id)
      .select("*, profiles:creator_id ( full_name, email )")
      .single();

    if (updateErr) {
      console.warn("[Campaign Close] Status='Closed' update restricted by DB trigger; closing via deadline:", updateErr.message);
      const { data: dlCamp } = await supabaseAdmin
        .from("campaigns")
        .update({
          deadline: new Date().toISOString(),
        })
        .eq("id", campaign.id)
        .eq("creator_id", user.id)
        .select("*, profiles:creator_id ( full_name, email )")
        .single();
      if (dlCamp) updatedCamp = dlCamp;
    } else if (closedCamp) {
      updatedCamp = closedCamp;
    }

    // 2. Automatically ensure authoritative settlement record exists
    let settlement = await ensureCampaignSettlementRecord(campaign.id);

    // 3. Attempt automated Stripe Connect payout if creator has onboarded
    settlement = await executeAutomatedStripePayout(settlement, updatedCamp.creator_id, updatedCamp.title);

    // 4. Send campaign-ended notification if not already sent
    try {
      const gross = Number(settlement.gross_amount) || 0;
      const commission = Number(settlement.platform_commission_amount) || 0;
      const creatorPayable = Number(settlement.net_payout_amount) || 0;

      const { data: bankRow } = await supabaseAdmin
        .from("actor_payout_details")
        .select("account_number")
        .eq("profile_id", updatedCamp.creator_id)
        .maybeSingle();

      await sendCampaignEndedNotification({
        campaign: updatedCamp,
        creator: updatedCamp.profiles,
        gross,
        commission,
        creatorPayable,
        hasBankDetails: Boolean(bankRow?.account_number),
        payoutStatus: settlement.status === "paid" ? "Paid via Stripe Connect" : "Pending Disbursement",
      });
    } catch (mailErr) {
      console.error("[Manual Close] Failed to dispatch admin email:", mailErr);
    }

    console.log(`[Campaign Engine] Creator ${user.id} closed campaign "${updatedCamp.title}" (${updatedCamp.id}). Settlement available.`);

    return res.status(200).json({
      success: true,
      message: "Campaign closed successfully. Settlement invoice is now available.",
      campaign: updatedCamp,
      settlement,
    });
  } catch (err) {
    console.error("Error closing campaign:", err);
    return res.status(500).json({ error: "Could not close the campaign. Please try again." });
  }
});

// GET /api/creator/campaigns/:id/payout-status
// Returns the current payout status and accumulated breakdown for a campaign.
app.get("/api/creator/campaigns/:id/payout-status", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;

  try {
    const { data: campaign, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, creator_id, raised_amount, status")
      .eq("id", campaignId)
      .maybeSingle();

    if (campErr) throw campErr;
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });

    if (campaign.creator_id !== user.id) {
      return res.status(403).json({ error: "Unauthorized." });
    }

    const { data: payout } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*")
      .eq("campaign_id", campaignId)
      .order("created_at", { ascending: false })
      .maybeSingle();

    const gross = Number(campaign.raised_amount) || 0;

    const { data: txns } = await supabaseAdmin
      .from("payment_transactions")
      .select("amount, currency, donor_country, status")
      .eq("campaign_id", campaign.id)
      .in("status", ["captured", "success"]);

    const fees = calculateCampaignFees(gross, txns || []);

    return res.status(200).json({
      campaignId,
      grossAmount: fees.grossAmount,
      platformCommissionRate: fees.platformCommissionRate,
      estimatedGatewayFees: fees.gatewayProcessingFees,
      estimatedCommission: fees.platformCommissionAmount,
      estimatedNetPayout: fees.netPayoutAmount,
      feeBreakdown: fees.feeBreakdown,
      payout: payout || null,
    });
  } catch (err) {
    console.error("Error getting payout status:", err);
    return res.status(500).json({ error: "Could not retrieve payout status." });
  }
});

// GET /api/creator/bank-payouts
// Returns creator-level Stripe bank payouts (decoupled from individual campaigns)
app.get("/api/creator/bank-payouts", verifyLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { data: payouts, error } = await supabaseAdmin
      .from("creator_bank_payouts")
      .select("id, stripe_payout_id, amount, currency, status, arrival_date, confirmed_paid_at, destination_type, destination_bank_name, destination_bank_last4, failure_code, failure_message, created_at")
      .eq("creator_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingTableError(error)) {
        return res.status(200).json({ payouts: [] });
      }
      throw error;
    }

    return res.status(200).json({ payouts: payouts || [] });
  } catch (err) {
    console.error("Error retrieving creator bank payouts:", err);
    return res.status(500).json({ error: "Could not retrieve creator bank payouts." });
  }
});

// Helper to structure authoritative invoice data from database payout row
function buildPayoutInvoiceData(payout) {
  return {
    id: payout.id,
    invoiceNumber: payout.invoice_number || `INV-${payout.id.slice(0, 8).toUpperCase()}`,
    status: payout.status,
    issuedAt: payout.requested_at,
    reviewedAt: payout.reviewed_at,
    paidAt: payout.paid_at,
    bankTransferReference: payout.bank_transfer_reference,
    adminNotes: payout.admin_notes,
    campaign: {
      id: payout.campaigns?.id || payout.campaign_id,
      title: payout.campaigns?.title || "Campaign",
      backersCount: payout.campaigns?.backers_count || 0,
    },
    creator: {
      fullName: payout.profiles?.full_name || "Creator",
      email: payout.profiles?.email || "",
    },
    bank: {
      bankName: payout.payout_bank_name,
      accountHolder: payout.payout_account_holder,
      accountNumberMasked: payout.payout_account_number
        ? `•••• •••• •••• ${payout.payout_account_number.slice(-4)}`
        : "••••",
      ifscCode: payout.payout_ifsc_code,
      sortCode: payout.payout_sort_code,
      countryCode: payout.payout_country_code,
    },
    financials: {
      currency: payout.currency || "USD",
      grossAmount: Number(payout.gross_amount),
      gatewayProcessingFees: Number(payout.gateway_processing_fees),
      platformCommissionRate: Number(payout.platform_commission_rate),
      platformCommissionAmount: Number(payout.platform_commission_amount),
      netPayoutAmount: Number(payout.net_payout_amount),
      feeBreakdown: payout.fee_breakdown || null,
    },
  };
}

// Streams the authoritative vector PDF invoice as an HTTP attachment response
async function streamInvoicePdfResponse(invoiceData, res) {
  const safeCampaignSlug = (invoiceData.campaign.title || invoiceData.campaign.id || "campaign")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
  const filename = `Arishu-Films-Payout-Invoice-${safeCampaignSlug || invoiceData.id}.pdf`;

  const pdfBuffer = await generatePayoutInvoiceBuffer(invoiceData);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Length", pdfBuffer.length);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.status(200).send(pdfBuffer);
}

// Verifies caller authorization (campaign creator or admin) and fetches payout record
async function fetchAuthorizedPayout(payoutId, user) {
  const { data: payout, error: pErr } = await supabaseAdmin
    .from("campaign_payouts")
    .select("*, campaigns:campaign_id ( title, id, raised_amount, backers_count ), profiles:creator_id ( full_name, email )")
    .eq("id", payoutId)
    .maybeSingle();

  if (pErr) throw pErr;
  if (!payout) return { errorStatus: 404, errorMessage: "Payout invoice not found." };

  const isCreator = payout.creator_id === user.id;
  let isAdmin = false;
  if (!isCreator) {
    const { data: adminRow } = await supabaseAdmin
      .from("admin_users")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    isAdmin = Boolean(adminRow);
  }

  if (!isCreator && !isAdmin) {
    return { errorStatus: 403, errorMessage: "Unauthorized to view this invoice." };
  }

  return { payout };
}

// GET /api/payouts/:id/invoice
// Fetches full settlement invoice data for creators and admins (JSON by default, PDF on request)
app.get("/api/payouts/:id/invoice", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { payout: authorizedPayout, errorStatus, errorMessage: authError } = await fetchAuthorizedPayout(req.params.id, user);
    if (authError) return res.status(errorStatus).json({ error: authError });

    const invoiceData = buildPayoutInvoiceData(authorizedPayout);

    const isPdfRequest =
      req.query.download === "pdf" ||
      req.query.format === "pdf" ||
      req.headers.accept?.includes("application/pdf");

    if (isPdfRequest) {
      return await streamInvoicePdfResponse(invoiceData, res);
    }

    return res.status(200).json({
      success: true,
      invoice: invoiceData,
    });
  } catch (err) {
    console.error("Error fetching invoice:", err);
    return res.status(500).json({ error: "Could not fetch settlement invoice." });
  }
});

// GET /api/payouts/:id/invoice/pdf — Dedicated endpoint to stream payout PDF directly
app.get("/api/payouts/:id/invoice/pdf", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const { payout: authorizedPayout, errorStatus, errorMessage: authError } = await fetchAuthorizedPayout(req.params.id, user);
    if (authError) return res.status(errorStatus).json({ error: authError });

    const invoiceData = buildPayoutInvoiceData(authorizedPayout);
    return await streamInvoicePdfResponse(invoiceData, res);
  } catch (err) {
    console.error("Error streaming payout invoice PDF:", err);
    return res.status(500).json({
      error: "Could not generate settlement invoice PDF.",
      message: err?.message || String(err),
      name: err?.name,
      code: err?.code,
      stack: err?.stack,
    });
  }
});

// Common handler for creator campaign invoice PDF
async function handleCreatorCampaignInvoicePdf(req, res) {
  const user = await requireUser(req, res);
  if (!user) return;

  const campaignId = req.params.id;

  try {
    // 1. Fetch campaign to verify existence and authorization
    const { data: campaign, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, creator_id, status, deadline")
      .eq("id", campaignId)
      .maybeSingle();

    if (campErr) throw campErr;
    if (!campaign) return res.status(404).json({ error: "Campaign not found." });

    const isCreator = campaign.creator_id === user.id;
    let isAdmin = false;
    if (!isCreator) {
      const { data: adminRow } = await supabaseAdmin
        .from("admin_users")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      isAdmin = Boolean(adminRow);
    }

    if (!isCreator && !isAdmin) {
      return res.status(403).json({ error: "Unauthorized to access this settlement invoice." });
    }

    // 2. Active campaign check (Test 1: Active campaign does not incorrectly show invoice as settlement invoice)
    const isEnded = campaign.status === "Closed" || (campaign.deadline && new Date(campaign.deadline) <= new Date());
    if (!isEnded && !isAdmin) {
      return res.status(400).json({
        error: "Campaign is currently active. The authoritative settlement invoice is generated once the campaign has closed.",
      });
    }

    // 3. Automatically ensure authoritative settlement record exists without requiring creator payout request
    const payout = await ensureCampaignSettlementRecord(campaignId);

    const invoiceData = buildPayoutInvoiceData(payout);
    return await streamInvoicePdfResponse(invoiceData, res);
  } catch (err) {
    console.error("Error downloading campaign invoice PDF:", err);
    return res.status(500).json({
      error: "Could not generate settlement invoice PDF.",
      message: err?.message || String(err),
      name: err?.name,
      code: err?.code,
      stack: err?.stack,
    });
  }
}

// GET /api/creator/campaigns/:id/invoice/pdf — Dedicated endpoint
app.get("/api/creator/campaigns/:id/invoice/pdf", handleCreatorCampaignInvoicePdf);

// GET /api/creator/campaigns/:id/invoice/download — Backward compatible alias
app.get("/api/creator/campaigns/:id/invoice/download", handleCreatorCampaignInvoicePdf);


// GET /api/admin/payouts — Lists all withdrawal requests for admin review
app.get("/api/admin/payouts", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const { data: payouts, error } = await supabaseAdmin
      .from("campaign_payouts")
      .select("*, campaigns:campaign_id ( title, status, raised_amount ), profiles:creator_id ( full_name, email )")
      .order("requested_at", { ascending: false });

    if (error) throw error;
    return res.status(200).json({ payouts: payouts || [] });
  } catch (err) {
    console.error("Failed to load payouts for admin:", err);
    return res.status(500).json({ error: "Could not load payouts." });
  }
});

// POST /api/admin/payouts/:id/approve — Mark payout as approved
app.post("/api/admin/payouts/:id/approve", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const { gatewayProcessingFees, adminNotes } = req.body || {};
    
    // If admin explicitly customized the gateway fee from Stripe dashboard:
    let updateFields = {
      status: "approved",
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      admin_notes: adminNotes ? String(adminNotes).trim() : null,
    };

    if (gatewayProcessingFees !== undefined && !isNaN(Number(gatewayProcessingFees))) {
      const { data: existing } = await supabaseAdmin
        .from("campaign_payouts")
        .select("gross_amount, platform_commission_amount, fee_breakdown")
        .eq("id", req.params.id)
        .single();
      
      if (existing) {
        const gross = Number(existing.gross_amount);
        const comm = Number(existing.platform_commission_amount);
        const gFee = Math.round(Number(gatewayProcessingFees) * 100) / 100;
        // APPROVED BUSINESS RULE: Stripe processing fees are tracked on a separate
        // informational ledger and are NOT deducted from the creator gross payable.
        const net = Math.max(0, Math.round((gross - comm) * 100) / 100);
        updateFields.gateway_processing_fees = gFee;
        updateFields.net_payout_amount = net;

        const existingBreakdown = existing.fee_breakdown || {};
        updateFields.fee_breakdown = {
          ...existingBreakdown,
          total_gateway_fees: gFee,
          net_payout_amount: net,
          admin_verified_gateway_fee: true,
          itemized: [
            {
              type: "Verified Stripe Processing Costs (Balance Transaction)",
              rate: "Reconciled",
              gross: gross,
              fee: gFee,
            }
          ]
        };
      }
    }

    const { data: payout, error } = await supabaseAdmin
      .from("campaign_payouts")
      .update(updateFields)
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) throw error;
    return res.status(200).json({ success: true, payout });
  } catch (err) {
    console.error("Approve payout error:", err);
    return res.status(500).json({ error: "Could not approve payout." });
  }
});

// POST /api/admin/payouts/:id/mark-paid — Record that bank transfer has been disbursed
app.post("/api/admin/payouts/:id/mark-paid", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { bankTransferReference, adminNotes } = req.body || {};
  if (!bankTransferReference || !String(bankTransferReference).trim()) {
    return res.status(400).json({ error: "A bank transfer reference (e.g. UTR / transaction ID) is required." });
  }

  try {
    const { data: payout, error } = await supabaseAdmin
      .from("campaign_payouts")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        bank_transfer_reference: String(bankTransferReference).trim(),
        admin_notes: adminNotes ? String(adminNotes).trim() : null,
        reviewed_by: admin.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) throw error;
    console.log(`Payout marked PAID: ${payout.id} | Ref: ${bankTransferReference} | Net Amount: ${payout.net_payout_amount}`);
    return res.status(200).json({ success: true, payout });
  } catch (err) {
    console.error("Mark paid error:", err);
    return res.status(500).json({ error: "Could not mark payout as paid." });
  }
});

// POST /api/admin/payouts/:id/reject — Reject a payout request with note
app.post("/api/admin/payouts/:id/reject", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { reason } = req.body || {};
  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ error: "A rejection reason is required." });
  }

  try {
    const { data: payout, error } = await supabaseAdmin
      .from("campaign_payouts")
      .update({
        status: "rejected",
        admin_notes: String(reason).trim(),
        reviewed_by: admin.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) throw error;
    return res.status(200).json({ success: true, payout });
  } catch (err) {
    console.error("Reject payout error:", err);
    return res.status(500).json({ error: "Could not reject payout." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// SERVER-SIDE CAMPAIGN DEADLINE MONITOR & EMAIL DISPATCH ENGINE
//
// Automatically detects campaigns whose funding period has ended, transitions
// their status to "Closed", and dispatches an idempotent alert email to the
// platform administrative contact (info@arishufilms.com) and configured ADMIN_EMAILS.
//
// Critical Architectural Constraints:
// - Payouts are NEVER automated. No Stripe Connect. No automatic bank transfers.
// - Payouts are manually audited and disbursed via corporate bank wire by admin.
// - Notification is strictly idempotent: campaign_end_notification_sent ensures
//   no duplicate emails can ever be triggered even on frequent scheduler checks.
// ─────────────────────────────────────────────────────────────────────────────
async function checkCampaignDeadlines() {
  try {
    const now = new Date().toISOString();

    // Query campaigns with elapsed deadline that are not yet Closed
    const { data: candidates, error: fetchErr } = await supabaseAdmin
      .from("campaigns")
      .select("id, title, creator_id, raised_amount, goal_amount, deadline, status, profiles:creator_id ( full_name, email )")
      .lte("deadline", now)
      .neq("status", "Closed")
      .order("deadline", { ascending: true })
      .limit(50);

    if (fetchErr) {
      console.error("[Campaign Deadline Engine] Error querying expired campaigns:", fetchErr.message);
      return { processed: 0, error: fetchErr.message };
    }

    if (!candidates || candidates.length === 0) {
      return { processed: 0, expired: 0 };
    }

    console.log(`[Campaign Deadline Engine] Found ${candidates.length} campaign(s) past deadline ready to be Closed.`);
    let processedCount = 0;

    for (const camp of candidates) {
      // 1. Atomically transition campaign to 'Closed'
      const { data: claimedCamp, error: claimErr } = await supabaseAdmin
        .from("campaigns")
        .update({
          status: "Closed",
        })
        .eq("id", camp.id)
        .neq("status", "Closed")
        .select("*, profiles:creator_id ( full_name, email )")
        .maybeSingle();

      if (claimErr || !claimedCamp) {
        console.warn(`[Campaign Deadline Engine] Skipped campaign ${camp.id} (concurrently updated or already closed):`, claimErr?.message);
        continue;
      }

      console.log(`[Campaign Deadline Engine] Transitioned campaign ${camp.id} ("${camp.title}") to Closed.`);

      // 2. Automatically ensure authoritative settlement record exists
      let settlementRecord = null;
      try {
        settlementRecord = await ensureCampaignSettlementRecord(claimedCamp.id);
      } catch (settleErr) {
        console.error(`[Campaign Deadline Engine] Error ensuring settlement record for ${claimedCamp.id}:`, settleErr);
      }

      // Compute authoritative USD figures
      const gross = settlementRecord ? Number(settlementRecord.gross_amount) : (Number(claimedCamp.raised_amount) || 0);
      const commission = settlementRecord ? Number(settlementRecord.platform_commission_amount) : Math.round(gross * 0.01 * 100) / 100;
      const creatorPayable = settlementRecord ? Number(settlementRecord.net_payout_amount) : Math.max(0, Math.round((gross - commission) * 100) / 100);

      // Verify creator bank coordinates
      const { data: bankRow } = await supabaseAdmin
        .from("actor_payout_details")
        .select("account_number")
        .eq("profile_id", claimedCamp.creator_id)
        .maybeSingle();

      const hasBankDetails = Boolean(bankRow && bankRow.account_number);
      const payoutStatus = settlementRecord && settlementRecord.status === "paid" ? "Paid" : "Pending Disbursement";

      // 3. Dispatch idempotent notification email
      try {
        await sendCampaignEndedNotification({
          campaign: claimedCamp,
          creator: claimedCamp.profiles,
          gross,
          commission,
          creatorPayable,
          hasBankDetails,
          payoutStatus,
        });
        processedCount++;
        console.log(`[Campaign Deadline Engine] Campaign ${claimedCamp.id} notification successfully sent.`);
      } catch (mailErr) {
        console.error(`[Campaign Deadline Engine] Email failed for campaign ${claimedCamp.id}:`, mailErr.message);
      }
    }

    // 4. Automatically retry eligible pending campaign settlements
    let retrySummary = null;
    try {
      retrySummary = await retryPendingCampaignSettlements();
    } catch (retryErr) {
      console.warn("[Campaign Deadline Engine] Settlement retry error:", retryErr.message);
    }

    return {
      processed: processedCount,
      totalEligible: candidates.length,
      settlementRetries: retrySummary,
    };
  } catch (err) {
    console.error("[Campaign Deadline Engine] Fatal uncaught error:", err);
    return { processed: 0, error: err.message };
  }
}

// Every alias below runs the same global sweep: it closes expired campaigns,
// creates settlement records and emails creators. That is a side-effecting
// operation, so each alias authenticates its own kind of caller.
//
// Vercel sends `Authorization: Bearer $CRON_SECRET` on scheduled invocations
// when CRON_SECRET is set on the project. Until it is set the cron alias stays
// open, because locking it first would silently stop the daily sweep — the
// warning below is the prompt to set it.
function isAuthorisedCronCall(req) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) {
    console.warn(
      "[Security] CRON_SECRET is not set — /api/cron/check-campaign-deadlines is " +
      "reachable by anyone. Set CRON_SECRET in the Vercel project to lock it down."
    );
    return true;
  }
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ") && header.slice(7).trim() === secret) return true;
  const alt = req.headers["x-cron-secret"];
  return typeof alt === "string" && alt.trim() === secret;
}

// Handler for manual admin trigger, creator trigger, and automated server-side cron triggers
async function handleCheckCampaignDeadlinesRoute(req, res) {
  try {
    const result = await checkCampaignDeadlines();
    return res.status(200).json({
      success: true,
      message: "Campaign deadline audit completed.",
      result,
    });
  } catch (err) {
    console.error("Deadline check route error:", err);
    return res.status(500).json({ error: "Failed to run campaign deadline audit." });
  }
}

// Administrator-triggered audit.
async function adminDeadlineRoute(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return handleCheckCampaignDeadlinesRoute(req, res);
}
app.get("/api/admin/check-campaign-deadlines", adminDeadlineRoute);
app.post("/api/admin/check-campaign-deadlines", adminDeadlineRoute);

// Administrator-triggered manual settlement retry sweep
app.post("/api/admin/settlements/retry", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const result = await retryPendingCampaignSettlements({ force: true });
    return res.status(200).json({
      success: true,
      message: "Pending settlements retry sweep executed.",
      result,
    });
  } catch (err) {
    console.error("Admin settlement retry error:", err);
    return res.status(500).json({ error: "Failed to execute settlement retry sweep." });
  }
});

// Administrator-triggered targeted recovery for explicitly specified settlement IDs
app.post("/api/admin/settlements/targeted-retry", async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { settlementIds, force = false, dryRun = false } = req.body || {};

  if (!Array.isArray(settlementIds) || settlementIds.length === 0) {
    return res.status(400).json({
      error: "settlementIds must be a non-empty array of settlement UUIDs.",
    });
  }

  const uniqueIds = [...new Set(settlementIds.map(id => String(id).trim()))];
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  for (const id of uniqueIds) {
    if (!uuidRegex.test(id)) {
      return res.status(400).json({ error: `Invalid settlement ID format: ${id}` });
    }
  }

  const results = [];

  for (const id of uniqueIds) {
    try {
      // 1. Fetch settlement with campaign and creator profile
      const { data: settlement, error: sErr } = await supabaseAdmin
        .from("campaign_payouts")
        .select("*, campaigns:campaign_id ( id, title, status, raised_amount, creator_id, review_note ), profiles:creator_id ( id, email, full_name, stripe_account_id, stripe_payouts_enabled )")
        .eq("id", id)
        .maybeSingle();

      if (sErr || !settlement) {
        results.push({
          settlementId: id,
          eligible: false,
          status: "not_found",
          error: sErr ? sErr.message : "Settlement record not found.",
        });
        continue;
      }

      // Check if campaign is soft-archived / deleted
      if (settlement.campaigns?.review_note === "DELETED_BY_CREATOR") {
        results.push({
          settlementId: id,
          eligible: false,
          status: "campaign_archived",
          error: "Campaign is soft-archived (DELETED_BY_CREATOR) and excluded from settlement processing.",
        });
        continue;
      }

      // 2. Reject already completed or transferred settlements
      if (settlement.stripe_transfer_id || settlement.status === "in_transit" || settlement.status === "paid") {
        results.push({
          settlementId: id,
          eligible: false,
          status: "already_completed",
          stripe_transfer_id: settlement.stripe_transfer_id,
          settlementStatus: settlement.status,
          error: `Settlement is already ${settlement.status} with transfer ${settlement.stripe_transfer_id || 'reference'}.`,
        });
        continue;
      }

      // 3. Verify campaign closure
      const campStatus = settlement.campaigns?.status;
      if (campStatus !== "Closed" && campStatus !== "Completed") {
        results.push({
          settlementId: id,
          eligible: false,
          status: "campaign_not_closed",
          campaignStatus: campStatus,
          error: `Campaign is currently "${campStatus}". Settlements can only be processed for Closed or Completed campaigns.`,
        });
        continue;
      }

      // 4. Reconcile existing Stripe transfers (check if transfer was previously completed on Stripe)
      let existingStripeTransfer = null;
      if (stripe) {
        try {
          const transferList = await stripe.transfers.list({ limit: 100 });
          existingStripeTransfer = transferList.data.find(
            t => t.metadata && (t.metadata.settlementId === settlement.id || t.metadata.settlement_id === settlement.id)
          );
        } catch (tListErr) {
          console.warn(`[Targeted Retry] Could not list transfers to check existing transfer for ${settlement.id}:`, tListErr.message);
        }
      }

      if (existingStripeTransfer) {
        await supabaseAdmin
          .from("campaign_payouts")
          .update({
            status: "in_transit",
            stripe_transfer_id: existingStripeTransfer.id,
            stripe_transfer_status: "transferred",
            stripe_transfer_error: null,
            bank_transfer_reference: `Stripe Transfer ${existingStripeTransfer.id}`,
            admin_notes: `Reconciled with existing Stripe transfer ${existingStripeTransfer.id}.`,
            updated_at: new Date().toISOString(),
          })
          .eq("id", settlement.id);

        results.push({
          settlementId: id,
          eligible: false,
          status: "reconciled_existing_transfer",
          stripe_transfer_id: existingStripeTransfer.id,
          message: `Reconciled with existing Stripe transfer ${existingStripeTransfer.id}. No new transfer created.`,
        });
        continue;
      }

      // 5. Check active locks
      if (settlement.stripe_transfer_status === "transferring" && settlement.updated_at) {
        const lockAge = Date.now() - new Date(settlement.updated_at).getTime();
        const STALE_LOCK_MS = 15 * 60 * 1000;
        if (lockAge < STALE_LOCK_MS && !force) {
          results.push({
            settlementId: id,
            eligible: false,
            status: "active_lock",
            lockAgeSeconds: Math.round(lockAge / 1000),
            error: "Settlement is locked by an active transfer in another process (lock < 15 minutes old). Use force=true to override.",
          });
          continue;
        }
      }

      // 6. Creator account verification & Stripe capabilities
      const creatorId = settlement.creator_id || settlement.campaigns?.creator_id;
      const stripeAccountId = await getCreatorStripeAccountId(creatorId);
      if (!stripeAccountId) {
        results.push({
          settlementId: id,
          eligible: false,
          status: "creator_unconnected",
          creatorId,
          error: "Creator has not connected a Stripe account.",
        });
        continue;
      }

      if (stripe) {
        try {
          const liveAccount = await stripe.accounts.retrieve(stripeAccountId);
          if (!liveAccount.payouts_enabled) {
            results.push({
              settlementId: id,
              eligible: false,
              status: "creator_payouts_disabled",
              stripeAccountId,
              chargesEnabled: liveAccount.charges_enabled,
              payoutsEnabled: liveAccount.payouts_enabled,
              error: `Creator Stripe account ${stripeAccountId} does not have payouts enabled.`,
            });
            continue;
          }
        } catch (acctErr) {
          results.push({
            settlementId: id,
            eligible: false,
            status: "stripe_account_error",
            stripeAccountId,
            error: `Could not retrieve creator Stripe account: ${acctErr.message}`,
          });
          continue;
        }
      }

      // 7. Strictly verify campaign-specific Stripe funding
      const fundingCheck = await verifyCampaignStripeFunding(settlement.campaign_id, settlement.gross_amount);
      if (!fundingCheck.verified) {
        results.push({
          settlementId: id,
          eligible: false,
          status: "unbacked_funding",
          campaignId: settlement.campaign_id,
          grossAmount: settlement.gross_amount,
          netPayoutAmount: settlement.net_payout_amount,
          verifiedAmount: fundingCheck.verifiedAmount,
          error: `Missing Stripe-backed funding: ${fundingCheck.reason}`,
        });
        continue;
      }

      // 8. Dry run verification
      if (dryRun) {
        results.push({
          settlementId: id,
          eligible: true,
          status: "dry_run_passed",
          grossAmount: settlement.gross_amount,
          netPayoutAmount: settlement.net_payout_amount,
          stripeAccountId,
          message: "All pre-transfer eligibility and funding checks passed.",
        });
        continue;
      }

      // 9. Execute transfer
      const payoutResult = await executeAutomatedStripePayout(
        settlement,
        creatorId,
        settlement.campaigns?.title
      );

      results.push({
        settlementId: id,
        eligible: true,
        status: payoutResult.stripe_transfer_id ? "transferred" : "failed",
        stripe_transfer_id: payoutResult.stripe_transfer_id || null,
        stripe_transfer_status: payoutResult.stripe_transfer_status || null,
        error: payoutResult.stripe_transfer_error || null,
      });
    } catch (err) {
      results.push({
        settlementId: id,
        eligible: false,
        status: "error",
        error: err.message,
      });
    }
  }

  return res.status(200).json({
    success: true,
    totalRequested: uniqueIds.length,
    results,
  });
});

// Scheduler-triggered audit (Vercel cron, see backend/vercel.json).
async function cronDeadlineRoute(req, res) {
  if (!isAuthorisedCronCall(req)) {
    return res.status(401).json({ error: "Unauthorized." });
  }
  return handleCheckCampaignDeadlinesRoute(req, res);
}
app.get("/api/cron/check-campaign-deadlines", cronDeadlineRoute);
app.post("/api/cron/check-campaign-deadlines", cronDeadlineRoute);

// Creator-triggered audit: the campaigns page nudges this when it renders a
// campaign whose deadline has passed, so the row closes while they are looking
// at it instead of waiting for the daily cron. Any signed-in user may run it —
// the sweep is global and idempotent, and reveals nothing in its response.
async function creatorDeadlineRoute(req, res) {
  const user = await requireUser(req, res);
  if (!user) return;
  return handleCheckCampaignDeadlinesRoute(req, res);
}
app.get("/api/creator/campaigns/check-deadlines", creatorDeadlineRoute);
app.post("/api/creator/campaigns/check-deadlines", creatorDeadlineRoute);

// Periodic deadline check runner (runs every 60s in persistent Node environments)
let deadlineCheckInterval = null;
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  deadlineCheckInterval = setInterval(() => {
    checkCampaignDeadlines().catch((err) => {
      console.error("[Campaign Deadline Engine] Periodic check error:", err.message);
    });
  }, 60000);

  // Initial check 5s after startup
  setTimeout(() => {
    checkCampaignDeadlines().catch((err) => {
      console.error("[Campaign Deadline Engine] Boot check error:", err.message);
    });
  }, 5000);
}

app.checkCampaignDeadlines = checkCampaignDeadlines;
app.verifyCampaignDeletionEligibility = verifyCampaignDeletionEligibility;
app.auditAccountDeletionState = auditAccountDeletionState;
app.processPendingSettlementsForCreator = processPendingSettlementsForCreator;
app.executeAutomatedStripePayout = executeAutomatedStripePayout;
app.ensureCampaignSettlementRecord = ensureCampaignSettlementRecord;
app.handleConnectAccountUpdated = handleConnectAccountUpdated;
app.calculateConnectAccountStatus = calculateConnectAccountStatus;
app.buildSafeConnectedAccountDetails = buildSafeConnectedAccountDetails;
app.retryPendingCampaignSettlements = retryPendingCampaignSettlements;
app.verifyCampaignStripeFunding = verifyCampaignStripeFunding;
app.isMissingTableError = isMissingTableError;
app.getExactlyOneCreatorByStripeAccountId = getExactlyOneCreatorByStripeAccountId;
app.claimWebhookEvent = claimWebhookEvent;
app.completeWebhookEventClaim = completeWebhookEventClaim;
app.releaseWebhookEventClaim = releaseWebhookEventClaim;
app.createSignedTicket = createSignedTicket;
app.verifySignedTicket = verifySignedTicket;
app.handleChargeRefunded = handleChargeRefunded;
app.insertSecureOtpRecord = insertSecureOtpRecord;
app.hashOtpCode = hashOtpCode;
app.otpCodeMatches = otpCodeMatches;
app.maskPhoneNumber = maskPhoneNumber;
app.setTwilioClient = (client) => { twilioClient = client; };
app.getTwilioClient = () => twilioClient;
app.resetOtpHashColumnAvailability = () => { otpHashColumnAvailable = true; };
app.setSupabaseAdmin = (client) => { supabaseAdmin = client; };
app.getSupabaseAdmin = () => supabaseAdmin;

// Start Server
if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
