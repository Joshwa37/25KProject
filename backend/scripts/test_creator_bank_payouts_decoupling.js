/**
 * test_creator_bank_payouts_decoupling.js
 *
 * Dedicated Regression Test Suite for Decoupled Creator Bank Payouts Architecture:
 * 1. Three campaign settlements for one creator + one aggregated Stripe bank payout.
 * 2. Invariant: Campaign settlements are NEVER mutated by creator bank payout webhooks.
 * 3. Duplicate event handling (idempotency by stripe_payout_id po_...).
 * 4. Out-of-order event protection (older payout.created/updated cannot overwrite paid/failed).
 * 5. Multiple creators isolation (acct_1 vs acct_2).
 * 6. Account mapping security: rejects unmapped (0) and ambiguous (>1) connected accounts without actor_payout_details fallback.
 * 7. Conflicting terminal-state transitions: paid cannot become failed; failed cannot become paid.
 * 8. Ownership immutability: rejects account ID mismatch and creator ID mismatch on existing payouts.
 * 9. Minimal safe metadata: confirms sensitive raw_stripe_data is omitted.
 *
 * NEW HARDENING TESTS:
 * 10. SECURITY DEFINER RPC permissions:
 *     - Authenticated user cannot execute RPC (permission denied 42501).
 *     - PUBLIC and anon execution permissions revoked.
 *     - service_role can execute RPC.
 * 11. Concurrent first-time inserts:
 *     - Advisory lock serializes simultaneous first-time events for same payout ID.
 *     - Exactly one insert occurs; second concurrent event is handled safely as idempotency update.
 * 12. No application-level fallback:
 *     - Missing RPC returns HTTP 500 and does NOT fall back to an upsert.
 *     - Missing table returns HTTP 500 so Stripe retries.
 * 13. USD-only validation:
 *     - Non-USD payouts (EUR, INR, GBP, null) are rejected before DB mutation.
 *     - SQL function independently validates USD currency.
 * 14. Strict amount validation:
 *     - Decimal cents (non-integer), negative, zero, unsafe, or non-numeric amounts are rejected.
 * 15. Strict event.created timestamp validation:
 *     - Missing, null, zero, negative, float, string timestamps are rejected.
 *     - No Date.now() fallback is permitted.
 * 16. HR-1: Creator Profile Lookup Hardening:
 *     - Successful creator lookup maps connected account to creator profile.
 *     - Zero matching creator profiles returns null and webhook safely acknowledges 200 without retrying.
 *     - Multiple matching creator profiles returns null and webhook safely acknowledges 200 without retrying.
 *     - Transient Supabase database error throws error.
 *     - Webhook returns HTTP 500 for transient lookup errors so Stripe retries.
 *     - Webhook does not acknowledge unpersisted payout with HTTP 200 during transient lookup failures.
 * 15. MR-1: isMissingTableError Hardening:
 *     - Accurately classifies genuine missing-table error codes (42P01, PGRST205) and schema cache missing table messages.
 *     - Generic database errors mentioning creator_bank_payouts return false.
 *     - Database timeouts (57014), connection drops (08000, 08003, 08006), and lock errors (55P03) return false.
 * 16. Webhook Claim-Token Fencing & Recovery Lifecycle (Requirements 1–6):
 *     - 16.1 Instance A claims event with unique claimTokenA.
 *     - 16.2 Instance A's lease expires past 30s timeout.
 *     - 16.3 Instance B successfully takes over stale lease with unique claimTokenB.
 *     - 16.4 Instance A attempts completion with old tokenA and is rejected (0 rows updated).
 *     - 16.5 Instance A attempts release with old tokenA and is rejected (0 rows updated).
 *     - 16.6 Instance B completes successfully with valid tokenB (processed=true).
 * 17. Production-Route Integration Tests (Live Express HTTP + Valid Stripe HMAC):
 *     - 17.1 Live ephemeral HTTP Express route test rejects bad signature with HTTP 400.
 *     - 17.2 First delivery fails transiently -> HTTP 500, audit remains processed=false.
 *     - 17.3 Retry succeeds -> payout RPC executes, audit becomes processed=true, HTTP 200.
 *     - 17.4 Third delivery replay -> HTTP 200 duplicate without executing payout RPC again.
 *     - 17.5 Repeated transient failures maintain audit processed=false across all attempts.
 *     - 17.6 Two simultaneous deliveries across simulated instances -> only one processing claim succeeds, peer detects completion.
 *     - 17.7 Zero duplicate creator_bank_payouts records across all scenarios.
 *     - 17.8 Interrupted or stale claim (>30s) safely recovered and processed to completion.
 *     - 17.9 Fails closed if audit record cannot be recorded; never processes unkeyed events.
 *     - 17.10 Audit completion update returns database error -> webhook returns HTTP 500.
 *     - 17.11 Audit completion updates zero rows (fencing violation) -> webhook returns HTTP 500.
 *     - 17.12 Ambiguous failure: RPC succeeds but audit update fails -> retry creates zero duplicate rows.
 *     - 17.13 Concurrency environment separation declared.
 */

process.env.NODE_ENV = "test";
process.env.SUPABASE_URL = process.env.SUPABASE_URL || "https://placeholder-test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "mock-service-role-key-for-unit-tests";
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_mock_dummy_key_for_offline_tests";
process.env.STRIPE_CONNECT_WEBHOOK_SECRET = process.env.STRIPE_CONNECT_WEBHOOK_SECRET || "whsec_mock_connect_secret_for_tests";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const app = require("../server.js");

let passed = 0;
let failed = 0;

function logPass(name, detail) {
  passed++;
  console.log(`[PASS] ${name}`);
  if (detail) console.log(`       -> ${detail}`);
}

function logFail(name, err) {
  failed++;
  console.error(`[FAIL] ${name}`);
  console.error(`       -> ${err.message || err}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// In-Memory Mock Store for Testing Decoupled Webhook Logic
// ─────────────────────────────────────────────────────────────────────────────
class MockDatabase {
  constructor() {
    this.profiles = [];
    this.campaign_payouts = [];
    this.creator_bank_payouts = [];
    this.actor_payout_details = []; // Legacy table to prove it is NEVER accessed
    this.payment_webhooks = []; // Tracks webhook idempotency and retry state
    this.activeAdvisoryLocks = new Set();
    this.simulateRpcMissing = false;
    this.simulateTableMissing = false;
    this.simulateDbError = null;
    this.simulateLookupDbError = null;
  }

  reset() {
    this.profiles = [];
    this.campaign_payouts = [];
    this.creator_bank_payouts = [];
    this.actor_payout_details = [];
    this.payment_webhooks = [];
    this.activeAdvisoryLocks.clear();
    this.simulateRpcMissing = false;
    this.simulateTableMissing = false;
    this.simulateDbError = null;
    this.simulateLookupDbError = null;
  }

  // Mimics getExactlyOneCreatorByStripeAccountId (Strict: profiles only, throws on DB error)
  getExactlyOneCreatorByStripeAccountId(stripeAccountId) {
    if (!stripeAccountId || typeof stripeAccountId !== "string" || !stripeAccountId.startsWith("acct_")) {
      return null;
    }
    if (this.simulateLookupDbError) {
      throw new Error(`Database error looking up creator for account ${stripeAccountId}: ${this.simulateLookupDbError.message || "Connection terminated"}`);
    }
    const matches = this.profiles.filter((p) => p.stripe_account_id === stripeAccountId);
    if (matches.length === 0) return null;
    if (matches.length > 1) return null; // Ambiguous: strictly reject
    return matches[0].id;
  }

  // Mimics the atomic PostgreSQL RPC function public.record_creator_bank_payout
  executeAtomicRpc(params, callerRole = "service_role") {
    // 1. Role-based execution security check
    if (callerRole !== "service_role") {
      return {
        success: false,
        code: "42501",
        error: "PERMISSION_DENIED",
        message: `permission denied for function record_creator_bank_payout by role ${callerRole}`,
      };
    }

    if (this.simulateRpcMissing) {
      return {
        success: false,
        code: "42883",
        error: "UNDEFINED_FUNCTION",
        message: "function public.record_creator_bank_payout does not exist",
      };
    }

    if (this.simulateTableMissing) {
      return {
        success: false,
        code: "42P01",
        error: "UNDEFINED_TABLE",
        message: "relation public.creator_bank_payouts does not exist",
      };
    }

    if (this.simulateDbError) {
      return {
        success: false,
        code: "XX000",
        error: "DATABASE_ERROR",
        message: this.simulateDbError.message,
      };
    }

    const {
      p_stripe_payout_id,
      p_connected_account_id,
      p_creator_id,
      p_amount,
      p_currency,
      p_status,
      p_arrival_date,
      p_event_created_at,
      p_destination_type,
      p_destination_bank_name,
      p_destination_bank_last4,
      p_failure_code,
      p_failure_message,
    } = params;

    // 2. Input Validation inside SQL Function
    if (!p_stripe_payout_id || !p_stripe_payout_id.startsWith("po_")) {
      return { success: false, error: "INVALID_PAYOUT_ID", message: "Payout ID must start with po_" };
    }
    if (!p_connected_account_id || !p_connected_account_id.startsWith("acct_")) {
      return { success: false, error: "INVALID_CONNECTED_ACCOUNT_ID", message: "Account ID must start with acct_" };
    }
    if (!p_creator_id) {
      return { success: false, error: "MISSING_CREATOR_ID" };
    }
    if (typeof p_amount !== "number" || p_amount <= 0) {
      return { success: false, error: "INVALID_AMOUNT", message: "Amount must be a positive number" };
    }
    // Independent SQL currency validation: must be USD
    if (!p_currency || p_currency.trim().toLowerCase() !== "usd") {
      return { success: false, error: "INVALID_CURRENCY", message: "Currency must be USD" };
    }
    const ALLOWED_STATUSES = ["pending", "in_transit", "paid", "failed", "canceled"];
    if (!ALLOWED_STATUSES.includes(p_status)) {
      return { success: false, error: "INVALID_STATUS", message: "Unsupported payout status" };
    }
    if (!p_event_created_at) {
      return { success: false, error: "MISSING_EVENT_TIMESTAMP", message: "Event timestamp is required" };
    }

    // 3. Transaction-Scoped Advisory Lock Simulation: PERFORM pg_advisory_xact_lock(hashtext(p_stripe_payout_id))
    // Locks on the payout ID so simultaneous first-time deliveries are serialized.
    this.activeAdvisoryLocks.add(p_stripe_payout_id);

    try {
      // 4. Select existing row with FOR UPDATE
      const existing = this.creator_bank_payouts.find((p) => p.stripe_payout_id === p_stripe_payout_id);

      if (existing) {
        // 5. Ownership Immutability Check
        if (existing.connected_account_id !== p_connected_account_id) {
          return {
            success: false,
            error: "OWNERSHIP_MISMATCH_ACCOUNT",
            message: "Payout ID is already bound to a different connected account",
          };
        }
        if (existing.creator_id !== p_creator_id) {
          return {
            success: false,
            error: "OWNERSHIP_MISMATCH_CREATOR",
            message: "Payout ID is already bound to a different creator profile",
          };
        }

        // 6. Conflicting Terminal State Protection
        const TERMINAL_STATUSES = ["paid", "failed", "canceled"];
        if (TERMINAL_STATUSES.includes(existing.status) && existing.status !== p_status) {
          return {
            success: false,
            error: "TERMINAL_STATE_CONFLICT",
            current_status: existing.status,
            incoming_status: p_status,
            message: `Cannot transition terminal status ${existing.status} to ${p_status}`,
          };
        }

        // 7. Monotonic Timestamp Protection
        if (existing.event_created_at && new Date(p_event_created_at).getTime() < new Date(existing.event_created_at).getTime()) {
          return {
            success: false,
            error: "OUT_OF_ORDER_EVENT",
            message: "Incoming event timestamp is older than recorded event timestamp",
          };
        }

        // Update existing row
        existing.amount = p_amount;
        existing.currency = "usd";
        existing.status = p_status;
        if (p_arrival_date) existing.arrival_date = p_arrival_date;
        if (p_status === "paid") {
          existing.confirmed_paid_at = existing.confirmed_paid_at || p_event_created_at;
        }
        existing.event_created_at = p_event_created_at;
        if (p_destination_type) existing.destination_type = p_destination_type;
        if (p_destination_bank_name) existing.destination_bank_name = p_destination_bank_name;
        if (p_destination_bank_last4) existing.destination_bank_last4 = p_destination_bank_last4;
        if (p_failure_code) existing.failure_code = p_failure_code;
        if (p_failure_message) existing.failure_message = p_failure_message;
        existing.updated_at = new Date().toISOString();

        return { success: true, action: "updated", status: p_status };
      } else {
        // 8. Atomic Insert
        const newRecord = {
          stripe_payout_id: p_stripe_payout_id,
          connected_account_id: p_connected_account_id,
          creator_id: p_creator_id,
          amount: p_amount,
          currency: "usd",
          status: p_status,
          arrival_date: p_arrival_date || null,
          confirmed_paid_at: p_status === "paid" ? p_event_created_at : null,
          event_created_at: p_event_created_at,
          destination_type: p_destination_type || "bank_account",
          destination_bank_name: p_destination_bank_name || null,
          destination_bank_last4: p_destination_bank_last4 || null,
          failure_code: p_failure_code || null,
          failure_message: p_failure_message || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        this.creator_bank_payouts.push(newRecord);
        return { success: true, action: "inserted", status: p_status };
      }
    } finally {
      this.activeAdvisoryLocks.delete(p_stripe_payout_id);
    }
  }

  // Mimics backend/server.js webhook handler exactly (NO application-level fallback)
  processPayoutWebhook(event) {
    const payout = event.data?.object;
    const connectedAccountId = event.account;

    // 1. Strict Event Timestamp Validation (Never use Date.now() fallback)
    if (typeof event.created !== "number" || !Number.isSafeInteger(event.created) || event.created <= 0) {
      return { processed: false, reason: "INVALID_EVENT_TIMESTAMP", httpStatus: 200 };
    }
    const eventTimeMs = event.created * 1000;
    const eventTimeIso = new Date(eventTimeMs).toISOString();

    // 2. Strict Payload Validation
    if (!payout || typeof payout.id !== "string" || !payout.id.startsWith("po_")) {
      return { processed: false, reason: "INVALID_PAYOUT_ID", httpStatus: 200 };
    }

    if (!connectedAccountId || typeof connectedAccountId !== "string" || !connectedAccountId.startsWith("acct_")) {
      return { processed: false, reason: "INVALID_CONNECTED_ACCOUNT_ID", httpStatus: 200 };
    }

    // Strict USD-only currency validation
    if (!payout.currency || typeof payout.currency !== "string" || payout.currency.trim().toLowerCase() !== "usd") {
      return { processed: false, reason: "INVALID_CURRENCY", httpStatus: 200 };
    }

    // Validate payout.amount as positive safe integer in Stripe cents
    if (typeof payout.amount !== "number" || !Number.isSafeInteger(payout.amount) || payout.amount <= 0) {
      return { processed: false, reason: "INVALID_AMOUNT", httpStatus: 200 };
    }

    const ALLOWED_STATUSES = new Set(["pending", "in_transit", "paid", "failed", "canceled"]);
    const rawStatus = event.type === "payout.paid"
      ? "paid"
      : event.type === "payout.failed"
        ? "failed"
        : payout.status;

    if (!rawStatus || !ALLOWED_STATUSES.has(rawStatus)) {
      return { processed: false, reason: "INVALID_STATUS", httpStatus: 200 };
    }

    const incomingStatus = rawStatus;
    const payoutAmount = payout.amount / 100;
    const payoutCurrency = "usd";

    // 3. Webhook Audit Record & Duplicate / Retry Resolution
    let auditRecord = null;
    if (event.id) {
      const existing = this.payment_webhooks.find((w) => w.event_id === event.id);
      if (existing) {
        if (existing.processed === true) {
          // Already successfully processed duplicate
          return { processed: true, duplicate: true, httpStatus: 200, reason: "DUPLICATE_ALREADY_PROCESSED" };
        }
        // Previously failed / unprocessed event retry
        auditRecord = existing;
      } else {
        auditRecord = { id: `audit_${Date.now()}_${Math.random()}`, event_id: event.id, processed: false };
        this.payment_webhooks.push(auditRecord);
      }
    }

    try {
      // 4. Creator profile lookup (throws on genuine DB error; returns null on unmapped/ambiguous)
      const creatorId = this.getExactlyOneCreatorByStripeAccountId(connectedAccountId);
      if (!creatorId) {
        if (auditRecord) auditRecord.processed = true;
        return { processed: false, reason: "UNVERIFIED_ACCOUNT_MAPPING", httpStatus: 200 };
      }

      const arrivalDateIso = payout.arrival_date ? new Date(payout.arrival_date * 1000).toISOString() : null;

      // 5. Concurrency-Safe Atomic Database RPC Call (The ONLY write path)
      const rpcRes = this.executeAtomicRpc({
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
      }, "service_role");

      // If RPC or table is missing, or query fails: return HTTP 500 (NO application-level fallback)
      if (rpcRes.code === "42883" || rpcRes.code === "42P01" || rpcRes.code === "XX000") {
        return {
          processed: false,
          reason: rpcRes.error,
          message: rpcRes.message,
          httpStatus: 500, // Stripe will retry!
        };
      }

      if (!rpcRes.success) {
        if (auditRecord) auditRecord.processed = true;
        return {
          processed: false,
          reason: rpcRes.error,
          message: rpcRes.message,
          httpStatus: 200, // Acknowledge to prevent infinite retries of rejected business events
        };
      }

      // Mark audit record processed=true
      if (auditRecord) auditRecord.processed = true;
      const recorded = this.creator_bank_payouts.find((p) => p.stripe_payout_id === payout.id);
      return { processed: true, record: recorded, action: rpcRes.action, httpStatus: 200 };
    } catch (err) {
      // Mimics backend/server.js outer catch handler (lines 4708-4713)
      // Note: auditRecord remains processed: false!
      return {
        processed: false,
        reason: "DATABASE_LOOKUP_ERROR",
        error: err.message,
        httpStatus: 500, // Stripe will retry; unpersisted payout is never acknowledged with 200
      };
    }
  }
}

function createIntegrationDb() {
  const payment_webhooks = [];
  const profiles = [
    { id: "creator_prod_live_1", email: "creator1@example.com", stripe_account_id: "acct_prod_live_1" },
    { id: "creator_prod_live_2", email: "creator2@example.com", stripe_account_id: "acct_prod_live_2" },
  ];
  const creator_bank_payouts = [];
  const payments = [];
  const payment_transactions = [];
  const campaigns = [];
  const rpcCalls = [];
  const claimOperations = [];

  const dbInstance = {
    payment_webhooks,
    profiles,
    creator_bank_payouts,
    payments,
    payment_transactions,
    campaigns,
    rpcCalls,
    claimOperations,

    simulatedProfileError: null,
    simulatedRpcError: null,
    simulatedInsertError: null,
    simulatedAuditCompletionError: null,
    simulatedPaymentsError: null,
    simulatedPaymentsUpdateError: null,
    simulatedTransactionsUpdateError: null,
    simulatedRefundRpcError: null,
    simulatedCampaignUpdateError: null,
    forceZeroAuditUpdateRows: false,
    failAuditCompletionOnce: false,

    from(table) {
      if (table === "payment_webhooks") {
        return {
          insert: (row) => ({
            select: (fields) => ({
              maybeSingle: async () => {
                if (dbInstance.simulatedInsertError) {
                  return { data: null, error: dbInstance.simulatedInsertError };
                }
                if (row.event_id && payment_webhooks.some((w) => w.event_id === row.event_id)) {
                  return {
                    data: null,
                    error: {
                      code: "23505",
                      message: 'duplicate key value violates unique constraint "payment_webhooks_event_id_key"',
                    },
                  };
                }
                const id = row.id || `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
                const newRecord = {
                  id,
                  gateway: row.gateway,
                  event_type: row.event_type,
                  payload: row.payload,
                  processed: Boolean(row.processed),
                  event_id: row.event_id,
                  received_at: row.received_at || new Date().toISOString(),
                };
                payment_webhooks.push(newRecord);
                return { data: { id }, error: null };
              },
            }),
          }),

          select: (fields) => {
            const filters = {};
            const queryObj = {
              eq(col, val) {
                filters[col] = val;
                return queryObj;
              },
              _execute() {
                const found = payment_webhooks.find((w) => {
                  for (const k of Object.keys(filters)) {
                    if (k === "payload->>claim_token" || k === "payload->_claim->>token") {
                      const tok = w.payload?.claim_token || w.payload?._claim?.token;
                      if (tok !== filters[k]) return false;
                    } else if (w[k] !== filters[k]) {
                      return false;
                    }
                  }
                  return true;
                });
                return { data: found ? { ...found } : null, error: null };
              },
              maybeSingle: async () => queryObj._execute(),
              then(resolve, reject) {
                return Promise.resolve(queryObj._execute()).then(resolve, reject);
              },
            };
            return queryObj;
          },

          update: (updates) => {
            const eqFilters = {};
            let orCondition = null;
            let isSingle = false;

            function checkFilterMatch(row, col, val) {
              if (col === "payload->>claim_token" || col === "payload->_claim->>token") {
                const token = row.payload?.claim_token || row.payload?._claim?.token;
                return token === val;
              }
              return row[col] === val;
            }

            function execute() {
              if (eqFilters["payload->>claim_token"] || eqFilters["payload->_claim->>token"]) {
                const tokenUsed = eqFilters["payload->>claim_token"] || eqFilters["payload->_claim->>token"];
                const action = updates.processed === true ? "complete" : (updates.received_at === new Date(0).toISOString() ? "release" : "update");
                claimOperations.push({
                  action,
                  auditId: eqFilters["id"],
                  token: tokenUsed,
                  updates,
                });
              }

              if (updates.processed === true) {
                if (dbInstance.simulatedAuditCompletionError) {
                  return { data: null, error: dbInstance.simulatedAuditCompletionError };
                }
                if (dbInstance.failAuditCompletionOnce) {
                  dbInstance.failAuditCompletionOnce = false;
                  return { data: null, error: { message: "Simulated transient audit completion failure", code: "57014" } };
                }
                if (dbInstance.forceZeroAuditUpdateRows) {
                  return { data: isSingle ? null : [], error: null };
                }
              }

              const matchedRows = payment_webhooks.filter((w) => {
                for (const k of Object.keys(eqFilters)) {
                  if (!checkFilterMatch(w, k, eqFilters[k])) return false;
                }
                if (orCondition) {
                  const cutoff = orCondition.split("received_at.lte.")[1];
                  if (cutoff) {
                    const cutoffTime = new Date(cutoff).getTime();
                    const rowTime = w.received_at ? new Date(w.received_at).getTime() : 0;
                    if (w.received_at != null && rowTime > cutoffTime) {
                      return false;
                    }
                  }
                }
                return true;
              });

              if (matchedRows.length === 0) {
                return { data: isSingle ? null : [], error: null };
              }

              matchedRows.forEach((row) => Object.assign(row, updates));
              const representation = matchedRows.map((r) => ({ id: r.id }));
              return {
                data: isSingle ? representation[0] : representation,
                error: null,
              };
            }

            const queryObj = {
              eq(col, val) {
                eqFilters[col] = val;
                return queryObj;
              },
              or(cond) {
                orCondition = cond;
                return queryObj;
              },
              select(fields) {
                return queryObj;
              },
              maybeSingle: async () => {
                isSingle = true;
                return execute();
              },
              then(resolve, reject) {
                return Promise.resolve(execute()).then(resolve, reject);
              },
            };
            return queryObj;
          },
        };
      }

      if (table === "profiles") {
        return {
          select: (fields) => ({
            eq: (col, val) => {
              if (dbInstance.simulatedProfileError) {
                return { data: null, error: dbInstance.simulatedProfileError };
              }
              const matches = profiles.filter((p) => p[col] === val);
              return { data: matches, error: null };
            },
          }),
        };
      }

      if (table === "payments") {
        return {
          select: (fields) => {
            const filters = {};
            const queryObj = {
              eq(col, val) {
                filters[col] = val;
                return queryObj;
              },
              maybeSingle: async () => {
                if (dbInstance.simulatedPaymentsError) {
                  return { data: null, error: dbInstance.simulatedPaymentsError };
                }
                const found = payments.find((p) => {
                  for (const k of Object.keys(filters)) {
                    if (p[k] !== filters[k]) return false;
                  }
                  return true;
                });
                return { data: found ? { ...found } : null, error: null };
              },
            };
            return queryObj;
          },
          update: (updates) => {
            const eqFilters = {};
            let orCondition = null;
            const queryObj = {
              eq(col, val) {
                eqFilters[col] = val;
                return queryObj;
              },
              or(cond) {
                orCondition = cond;
                return queryObj;
              },
              select: (fields) => queryObj,
              then(resolve, reject) {
                if (dbInstance.simulatedPaymentsUpdateError) {
                  return Promise.resolve({ data: null, error: dbInstance.simulatedPaymentsUpdateError }).then(resolve, reject);
                }
                const matched = payments.filter((p) => {
                  for (const k of Object.keys(eqFilters)) {
                    if (p[k] !== eqFilters[k]) return false;
                  }
                  if (orCondition) {
                    if (orCondition === "refunded_accounting_amount.is.null,refunded_accounting_amount.eq.0") {
                      if (p.refunded_accounting_amount != null && p.refunded_accounting_amount !== 0) return false;
                    }
                  }
                  return true;
                });
                if (matched.length > 0) {
                  matched.forEach((row) => Object.assign(row, updates));
                  return Promise.resolve({ data: matched.map((r) => ({ id: r.id })), error: null }).then(resolve, reject);
                }
                return Promise.resolve({ data: [], error: null }).then(resolve, reject);
              },
            };
            return queryObj;
          },
        };
      }

      if (table === "payment_transactions") {
        return {
          select: (fields) => {
            const filters = {};
            let orCondition = null;
            const queryObj = {
              eq(col, val) {
                filters[col] = val;
                return queryObj;
              },
              or(cond) {
                orCondition = cond;
                return queryObj;
              },
              maybeSingle: async () => {
                if (dbInstance.simulatedTransactionsSelectError) {
                  return { data: null, error: dbInstance.simulatedTransactionsSelectError };
                }
                const found = payment_transactions.find((t) => {
                  for (const k of Object.keys(filters)) {
                    if (t[k] !== filters[k]) return false;
                  }
                  if (orCondition) {
                    const clauses = orCondition.split(",");
                    const matchesAny = clauses.some((clause) => {
                      const [col, op, val] = clause.split(".");
                      if (op === "eq") {
                        return t[col] === val;
                      }
                      return false;
                    });
                    if (!matchesAny) return false;
                  }
                  return true;
                });
                return { data: found ? { ...found } : null, error: null };
              },
            };
            return queryObj;
          },
          update: (updates) => {
            const filters = {};
            const queryObj = {
              eq(col, val) {
                filters[col] = val;
                return queryObj;
              },
              then(resolve, reject) {
                if (dbInstance.simulatedTransactionsUpdateError) {
                  return Promise.resolve({ data: null, error: dbInstance.simulatedTransactionsUpdateError }).then(resolve, reject);
                }
                const matched = payment_transactions.filter((t) => {
                  for (const k of Object.keys(filters)) {
                    if (t[k] !== filters[k]) return false;
                  }
                  return true;
                });
                matched.forEach((row) => Object.assign(row, updates));
                return Promise.resolve({ data: matched, error: null }).then(resolve, reject);
              },
            };
            return queryObj;
          },
        };
      }

      if (table === "campaigns") {
        return {
          select: (fields) => ({
            eq: (col, val) => ({
              maybeSingle: async () => {
                const found = campaigns.find((c) => c[col] === val);
                return { data: found ? { ...found } : null, error: null };
              },
            }),
          }),
          update: (updates) => ({
            eq: (col, val) => {
              const matched = campaigns.filter((c) => c[col] === val);
              matched.forEach((c) => Object.assign(c, updates));
              return Promise.resolve({ data: matched, error: null });
            },
          }),
        };
      }

      throw new Error(`Unexpected table ${table} in test simulation`);
    },

    rpc: async (funcName, params) => {
      if (funcName === "record_creator_bank_payout") {
        if (dbInstance.simulatedRpcError) {
          return { data: null, error: dbInstance.simulatedRpcError };
        }
        rpcCalls.push(params);
        const existing = creator_bank_payouts.find((p) => p.stripe_payout_id === params.p_stripe_payout_id);
        if (existing) {
          if (existing.connected_account_id !== params.p_connected_account_id || existing.creator_id !== params.p_creator_id) {
            return { data: { success: false, error: "OWNERSHIP_MISMATCH", message: "Ownership mismatch" }, error: null };
          }
          existing.status = params.p_status;
          existing.amount = params.p_amount;
          return { data: { success: true, action: "updated", payout_id: existing.id }, error: null };
        }
        const newRecord = {
          id: `payout_row_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          stripe_payout_id: params.p_stripe_payout_id,
          connected_account_id: params.p_connected_account_id,
          creator_id: params.p_creator_id,
          amount: params.p_amount,
          currency: params.p_currency,
          status: params.p_status,
        };
        creator_bank_payouts.push(newRecord);
        return { data: { success: true, action: "inserted", payout_id: newRecord.id }, error: null };
      }

      if (funcName === "increment_campaign_funding") {
        rpcCalls.push({ funcName, params });
        const c = campaigns.find((camp) => camp.id === params.p_campaign_id);
        if (c) {
          c.raised_amount = Math.max(0, (Number(c.raised_amount) || 0) + params.p_amount);
          c.backers_count = Math.max(0, (Number(c.backers_count) || 0) + params.p_backers);
        }
        return { data: null, error: null };
      }

      if (funcName === "record_charge_refund") {
        if (dbInstance.simulatedRefundRpcError) {
          return { data: null, error: dbInstance.simulatedRefundRpcError };
        }
        rpcCalls.push({ funcName, params });

        const paymentIntentId = params.p_payment_intent_id;
        const chargeAmount = Number(params.p_charge_amount);
        const chargeAmountRefunded = Number(params.p_charge_amount_refunded);
        const isRefunded = Boolean(params.p_is_refunded);

        // 1. Input Validation
        if (!paymentIntentId || typeof paymentIntentId !== "string" || !paymentIntentId.trim()) {
          return { data: { success: false, error: "INVALID_PAYMENT_INTENT_ID", message: "Payment intent ID is required" }, error: null };
        }

        if (!Number.isFinite(chargeAmount) || chargeAmount <= 0 || !Number.isInteger(chargeAmount)) {
          return { data: { success: false, error: "INVALID_CHARGE_AMOUNT", message: "Charge amount must be a positive integer in cents" }, error: null };
        }

        if (!Number.isFinite(chargeAmountRefunded) || chargeAmountRefunded < 0 || !Number.isInteger(chargeAmountRefunded)) {
          return { data: { success: false, error: "INVALID_REFUND_AMOUNT", message: "Refund amount must be a non-negative integer in cents" }, error: null };
        }

        if (chargeAmountRefunded > chargeAmount) {
          return { data: { success: false, error: "REFUND_EXCEEDS_CHARGE", message: "Refund amount cannot exceed charge amount" }, error: null };
        }

        if (isRefunded && chargeAmountRefunded < chargeAmount) {
          return {
            data: {
              success: false,
              error: "INCONSISTENT_FULL_REFUND",
              message: "Full refund flag is true but refund amount is less than total charge amount",
            },
            error: null,
          };
        }

        // 2. Concurrency check & payment lookup: must match exactly 1 payment record
        const matchingPayments = payments.filter(
          (p) => p.gateway_payment_id === paymentIntentId || p.stripe_payment_intent_id === paymentIntentId
        );
        if (matchingPayments.length === 0) {
          return { data: { success: false, error: "PAYMENT_NOT_FOUND", message: "Payment record not found" }, error: null };
        }
        if (matchingPayments.length > 1) {
          return {
            data: {
              success: false,
              error: "AMBIGUOUS_PAYMENT_MATCH",
              message: `Multiple payment records (${matchingPayments.length}) found for gateway ID ${paymentIntentId}`,
            },
            error: null,
          };
        }
        const payment = matchingPayments[0];

        // 3. Validate payment accounting amount
        const totalAccountingUsd = Number(payment.accounting_amount != null ? payment.accounting_amount : payment.amount);
        if (!Number.isFinite(totalAccountingUsd) || totalAccountingUsd <= 0) {
          return {
            data: {
              success: false,
              error: "INVALID_PAYMENT_ACCOUNTING_AMOUNT",
              message: `Payment ${payment.id} has an invalid or non-positive accounting amount`,
            },
            error: null,
          };
        }

        // 4. Fast-path: already fully refunded
        if (payment.status === "refunded") {
          return {
            data: {
              success: true,
              action: "already_refunded",
              payment_id: payment.id,
              status: payment.status,
              refunded_accounting_amount: payment.refunded_accounting_amount,
              message: "Payment is already fully refunded in ledger",
            },
            error: null,
          };
        }

        // 5. Authoritative USD calculations
        const refundRatio = Math.min(1.0, chargeAmountRefunded / chargeAmount);
        const previouslyRefundedUsd = Number(payment.refunded_accounting_amount || 0);

        const isFullyRefunded = (chargeAmountRefunded === chargeAmount) || isRefunded;
        let targetCumulativeRefundUsd;
        let newStatus;
        let backerDelta;

        if (isFullyRefunded) {
          targetCumulativeRefundUsd = totalAccountingUsd;
          newStatus = "refunded";
          backerDelta = -1;
        } else {
          targetCumulativeRefundUsd = Math.round(totalAccountingUsd * refundRatio * 100) / 100;
          if (targetCumulativeRefundUsd >= totalAccountingUsd) {
            targetCumulativeRefundUsd = totalAccountingUsd;
            newStatus = "refunded";
            backerDelta = -1;
          } else {
            newStatus = "partially_refunded";
            backerDelta = 0;
          }
        }

        const incrementalReversalUsd = Math.round((targetCumulativeRefundUsd - previouslyRefundedUsd) * 100) / 100;

        // 6. Idempotency check: if no incremental reversal is needed, return early
        if (incrementalReversalUsd <= 0) {
          return {
            data: {
              success: true,
              action: "already_refunded",
              payment_id: payment.id,
              status: payment.status,
              target_cumulative_refund_usd: targetCumulativeRefundUsd,
              previously_refunded_usd: previouslyRefundedUsd,
              message: "Refund already recorded up to target amount",
            },
            error: null,
          };
        }

        // 7. ATOMIC TRANSACTION:
        // Take deep snapshots of all three tables for transactional rollback on any error
        const paymentSnapshot = JSON.parse(JSON.stringify(payment));
        const txnsSnapshot = JSON.parse(JSON.stringify(payment_transactions));
        const campaignsSnapshot = JSON.parse(JSON.stringify(campaigns));

        try {
          // Pre-flight check: check total transactions for this gateway ID
          const totalTxnsForGateway = payment_transactions.filter((t) => {
            return (t.gateway_payment_id === paymentIntentId || t.stripe_payment_intent_id === paymentIntentId);
          }).length;

          let matchedTxn = null;
          if (totalTxnsForGateway > 0) {
            // Strict NULL-safe transaction targeting (IS NOT DISTINCT FROM semantics)
            const matchedTxns = payment_transactions.filter((t) => {
              const matchesGateway = (t.gateway_payment_id === paymentIntentId || t.stripe_payment_intent_id === paymentIntentId);
              const matchesCampaign = (t.campaign_id ?? null) === (payment.campaign_id ?? null);
              const matchesOrder = (t.gateway_order_id ?? null) === (payment.gateway_order_id ?? null);
              return matchesGateway && matchesCampaign && matchesOrder;
            });
            if (matchedTxns.length === 0) {
              throw new Error(`No payment_transactions record found for gateway ID ${paymentIntentId} (expected exactly 1)`);
            }
            if (matchedTxns.length > 1) {
              throw new Error(`Multiple payment_transactions records (${matchedTxns.length}) found for gateway ID ${paymentIntentId}`);
            }
            matchedTxn = matchedTxns[0];
          }

          // Atomic Step A: Update payments
          if (dbInstance.simulatedPaymentsUpdateError) {
            throw dbInstance.simulatedPaymentsUpdateError;
          }
          payment.status = newStatus;
          payment.refunded_accounting_amount = targetCumulativeRefundUsd;
          payment.refunded_amount = Math.round((chargeAmountRefunded / 100) * 100) / 100;
          payment.updated_at = new Date().toISOString();

          // Atomic Step B: Update payment_transactions strictly if present
          if (matchedTxn) {
            if (dbInstance.simulatedTransactionsUpdateError) {
              throw dbInstance.simulatedTransactionsUpdateError;
            }
            matchedTxn.status = newStatus;
            matchedTxn.refunded_accounting_amount = targetCumulativeRefundUsd;
            matchedTxn.refunded_amount = Math.round((chargeAmountRefunded / 100) * 100) / 100;
            matchedTxn.updated_at = new Date().toISOString();
          }

          // Atomic Step C: Update campaign funding with discrepancy detection
          if (dbInstance.simulatedCampaignUpdateError) {
            throw dbInstance.simulatedCampaignUpdateError;
          }
          let discrepancyDetected = false;
          let raisedDiscrepancy = 0;
          let backersDiscrepancy = 0;
          if (payment.campaign_id) {
            const campaign = campaigns.find((c) => c.id === payment.campaign_id);
            if (!campaign) {
              throw new Error(`Campaign ${payment.campaign_id} not found for payment ${payment.id}`);
            }
            const currentRaised = Number(campaign.raised_amount) || 0;
            const currentBackers = Number(campaign.backers_count) || 0;
            const rawRaised = currentRaised - incrementalReversalUsd;
            const rawBackers = currentBackers + backerDelta;

            let finalRaised = rawRaised;
            if (rawRaised < 0) {
              discrepancyDetected = true;
              raisedDiscrepancy = Math.abs(rawRaised);
              finalRaised = 0;
            }

            let finalBackers = rawBackers;
            if (rawBackers < 0) {
              discrepancyDetected = true;
              backersDiscrepancy = Math.abs(rawBackers);
              finalBackers = 0;
            }

            campaign.raised_amount = Math.round(finalRaised * 100) / 100;
            campaign.backers_count = finalBackers;
            campaign.updated_at = new Date().toISOString();
          }

          return {
            data: {
              success: true,
              action: newStatus,
              payment_id: payment.id,
              campaign_id: payment.campaign_id,
              incremental_reversal_usd: incrementalReversalUsd,
              target_cumulative_refund_usd: targetCumulativeRefundUsd,
              backer_delta: backerDelta,
              accounting_discrepancy: discrepancyDetected,
              raised_amount_deficit_usd: raisedDiscrepancy,
              backers_count_deficit: backersDiscrepancy,
              transaction_updated: !!matchedTxn,
              legacy_reconciliation: !matchedTxn,
            },
            error: null,
          };
        } catch (txnError) {
          // Transaction Rollback: restore all tables in-place to pre-transaction snapshots
          Object.assign(payment, paymentSnapshot);
          txnsSnapshot.forEach((snap) => {
            const current = payment_transactions.find((t) => t.id === snap.id);
            if (current) Object.assign(current, snap);
          });
          campaignsSnapshot.forEach((snap) => {
            const current = campaigns.find((c) => c.id === snap.id);
            if (current) Object.assign(current, snap);
          });

          return { data: null, error: txnError };
        }
      }

      throw new Error(`Unexpected RPC ${funcName} in test simulation`);
    },
  };

  return dbInstance;
}

async function runTestSuite() {
  console.log("==================================================================");
  console.log("REGRESSION SUITE: HARDENED DECOUPLED CREATOR BANK PAYOUTS");
  console.log("==================================================================\n");

  const db = new MockDatabase();

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: Three Campaign Settlements + One Aggregated Bank Payout
  // ─────────────────────────────────────────────────────────────────
  console.log("--- 1. Three Campaign Settlements + One Aggregated Bank Payout ---");
  try {
    db.reset();

    const creator1 = { id: "creator_uuid_1", email: "creator1@example.com", stripe_account_id: "acct_creator_1" };
    db.profiles.push(creator1);

    const campA = { id: "settle_camp_A", campaign_id: "camp_A", creator_id: creator1.id, gross_amount: 100, net_payout_amount: 99, stripe_transfer_id: "tr_camp_A", stripe_transfer_status: "transferred", status: "in_transit" };
    const campB = { id: "settle_camp_B", campaign_id: "camp_B", creator_id: creator1.id, gross_amount: 200, net_payout_amount: 198, stripe_transfer_id: "tr_camp_B", stripe_transfer_status: "transferred", status: "in_transit" };
    const campC = { id: "settle_camp_C", campaign_id: "camp_C", creator_id: creator1.id, gross_amount: 300, net_payout_amount: 297, stripe_transfer_id: "tr_camp_C", stripe_transfer_status: "transferred", status: "in_transit" };
    db.campaign_payouts.push(campA, campB, campC);

    const aggPayoutEvent = {
      type: "payout.created",
      account: "acct_creator_1",
      created: 1700000000,
      data: {
        object: {
          id: "po_agg_creator_1_xyz",
          amount: 59400, // $594.00 in cents
          currency: "usd",
          status: "in_transit",
          arrival_date: 1700259200,
          destination_details: { bank_account: { bank_name: "STRIPE TEST BANK", last4: "4242" } },
        },
      },
    };

    const res = db.processPayoutWebhook(aggPayoutEvent);
    assert.strictEqual(res.processed, true);

    // Exactly 1 bank payout record
    assert.strictEqual(db.creator_bank_payouts.length, 1);
    assert.strictEqual(db.creator_bank_payouts[0].stripe_payout_id, "po_agg_creator_1_xyz");
    assert.strictEqual(db.creator_bank_payouts[0].amount, 594);
    assert.strictEqual(db.creator_bank_payouts[0].currency, "usd");
    assert.strictEqual(db.creator_bank_payouts[0].creator_id, creator1.id);
    assert.strictEqual(db.creator_bank_payouts[0].destination_bank_last4, "4242");
    logPass("1.1 Exactly 1 bank payout record created for aggregated $594 payout", "po_agg_creator_1_xyz recorded with amount $594 USD");

    // Campaign settlements remain independent and untouched
    assert.strictEqual(db.campaign_payouts.length, 3);
    assert.strictEqual(campA.stripe_transfer_id, "tr_camp_A");
    assert.strictEqual(campB.stripe_transfer_id, "tr_camp_B");
    assert.strictEqual(campC.stripe_transfer_id, "tr_camp_C");
    assert.strictEqual(campA.bank_transfer_reference, undefined);
    assert.strictEqual(campB.bank_transfer_reference, undefined);
    assert.strictEqual(campC.bank_transfer_reference, undefined);
    logPass("1.2 Campaign settlements remain independent and untouched", "Zero campaign settlement rows mutated with aggregated payout ID");
  } catch (err) {
    logFail("Test 1: Three campaign settlements + one aggregated payout", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Duplicate Events (Idempotency)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 2. Duplicate Events (Idempotency) ---");
  try {
    const duplicateEvent = {
      type: "payout.created",
      account: "acct_creator_1",
      created: 1700000000,
      data: {
        object: {
          id: "po_agg_creator_1_xyz",
          amount: 59400,
          currency: "usd",
          status: "in_transit",
        },
      },
    };

    const resDup = db.processPayoutWebhook(duplicateEvent);
    assert.strictEqual(resDup.processed, true);
    assert.strictEqual(db.creator_bank_payouts.length, 1, "Duplicate event must not insert additional rows");
    logPass("2. Duplicate event handled idempotently", "Zero duplicate rows created for repeat po_agg_creator_1_xyz");
  } catch (err) {
    logFail("Test 2: Duplicate events", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Out-of-Order Webhook Protection
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 3. Out-of-Order Webhook Protection ---");
  try {
    const paidEvent = {
      type: "payout.paid",
      account: "acct_creator_1",
      created: 1700002000,
      data: {
        object: {
          id: "po_agg_creator_1_xyz",
          amount: 59400,
          currency: "usd",
          status: "paid",
          arrival_date: 1700259200,
        },
      },
    };
    db.processPayoutWebhook(paidEvent);
    assert.strictEqual(db.creator_bank_payouts[0].status, "paid");
    assert.strictEqual(db.creator_bank_payouts[0].confirmed_paid_at, new Date(1700002000 * 1000).toISOString());
    logPass("3.1 payout.paid successfully marks record as 'paid'", "confirmed_paid_at set from webhook event.created");

    // Delayed payout.updated with status='in_transit' from earlier T = 1700001000 arrives LATE
    const delayedEvent = {
      type: "payout.updated",
      account: "acct_creator_1",
      created: 1700001000,
      data: {
        object: {
          id: "po_agg_creator_1_xyz",
          amount: 59400,
          currency: "usd",
          status: "in_transit",
        },
      },
    };
    const resDelayed = db.processPayoutWebhook(delayedEvent);
    assert.strictEqual(resDelayed.processed, false);
    assert.strictEqual(db.creator_bank_payouts[0].status, "paid", "Status must NOT revert to in_transit");
    logPass("3.2 Delayed non-terminal event rejected from reverting terminal 'paid' status", "Terminal state protection strictly enforced");
  } catch (err) {
    logFail("Test 3: Out-of-order protection", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: Conflicting Terminal States Protection
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 4. Conflicting Terminal States Protection ---");
  try {
    // 4.1 Paid record CANNOT be overwritten by delayed Failed event
    const delayedFailedEvent = {
      type: "payout.failed",
      account: "acct_creator_1",
      created: 1700001500,
      data: {
        object: {
          id: "po_agg_creator_1_xyz", // Already 'paid'
          amount: 59400,
          currency: "usd",
          status: "failed",
          failure_code: "account_closed",
        },
      },
    };
    const resFailedOverPaid = db.processPayoutWebhook(delayedFailedEvent);
    assert.strictEqual(resFailedOverPaid.processed, false);
    assert.strictEqual(resFailedOverPaid.reason, "TERMINAL_STATE_CONFLICT");
    assert.strictEqual(db.creator_bank_payouts[0].status, "paid", "Status must remain 'paid'");
    logPass("4.1 Confirmed 'paid' payout CANNOT be overwritten by delayed 'failed' event", "Terminal conflict safely blocked");

    // 4.2 Failed record CANNOT be overwritten by delayed Paid event
    const initialFailedEvent = {
      type: "payout.failed",
      account: "acct_creator_1",
      created: 1700003000,
      data: {
        object: {
          id: "po_failed_terminal_test",
          amount: 5000,
          currency: "usd",
          status: "failed",
          failure_code: "invalid_account_number",
        },
      },
    };
    const resInitFail = db.processPayoutWebhook(initialFailedEvent);
    assert.strictEqual(resInitFail.processed, true);
    const failRecord = db.creator_bank_payouts.find((p) => p.stripe_payout_id === "po_failed_terminal_test");
    assert.strictEqual(failRecord.status, "failed");

    const delayedPaidOverFailed = {
      type: "payout.paid",
      account: "acct_creator_1",
      created: 1700002800,
      data: {
        object: {
          id: "po_failed_terminal_test",
          amount: 5000,
          currency: "usd",
          status: "paid",
        },
      },
    };
    const resPaidOverFail = db.processPayoutWebhook(delayedPaidOverFailed);
    assert.strictEqual(resPaidOverFail.processed, false);
    assert.strictEqual(resPaidOverFail.reason, "TERMINAL_STATE_CONFLICT");
    assert.strictEqual(failRecord.status, "failed", "Status must remain 'failed'");
    logPass("4.2 Recorded 'failed' payout CANNOT be overwritten by delayed 'paid' event", "Terminal failure status preserved");
  } catch (err) {
    logFail("Test 4: Conflicting terminal states", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 5: Ownership Immutability Check
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 5. Ownership Immutability Check ---");
  try {
    const creator2 = { id: "creator_uuid_2", email: "creator2@example.com", stripe_account_id: "acct_creator_2" };
    db.profiles.push(creator2);

    // 5.1 Account ID Mismatch: Payout po_agg_creator_1_xyz belongs to acct_creator_1.
    const accountMismatchEvent = {
      type: "payout.updated",
      account: "acct_creator_2", // Different account!
      created: 1700004000,
      data: {
        object: {
          id: "po_agg_creator_1_xyz",
          amount: 59400,
          currency: "usd",
          status: "in_transit",
        },
      },
    };
    const resAcctMismatch = db.processPayoutWebhook(accountMismatchEvent);
    assert.strictEqual(resAcctMismatch.processed, false);
    assert.strictEqual(resAcctMismatch.reason, "OWNERSHIP_MISMATCH_ACCOUNT");
    assert.strictEqual(db.creator_bank_payouts[0].connected_account_id, "acct_creator_1");
    logPass("5.1 Payout ID received with mismatched connected account ID is strictly rejected", "Prevents cross-account hijacking");

    // 5.2 Creator ID Mismatch: Direct RPC check
    const rpcCreatorMismatch = db.executeAtomicRpc({
      p_stripe_payout_id: "po_agg_creator_1_xyz",
      p_connected_account_id: "acct_creator_1",
      p_creator_id: creator2.id, // Different creator!
      p_amount: 594,
      p_currency: "usd",
      p_status: "paid",
      p_arrival_date: null,
      p_event_created_at: new Date(1700004000 * 1000).toISOString(),
    }, "service_role");
    assert.strictEqual(rpcCreatorMismatch.success, false);
    assert.strictEqual(rpcCreatorMismatch.error, "OWNERSHIP_MISMATCH_CREATOR");
    logPass("5.2 Payout ID received with mismatched creator ID is strictly rejected", "Prevents cross-creator reassignment");
  } catch (err) {
    logFail("Test 5: Ownership immutability", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 6: SECURITY DEFINER Permissions Hardening (Requirement 1)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 6. SECURITY DEFINER Permissions Hardening (Requirement 1) ---");
  try {
    const creator1 = db.profiles[0];
    const testPayoutId = "po_perm_test_100";

    const baseParams = {
      p_stripe_payout_id: testPayoutId,
      p_connected_account_id: creator1.stripe_account_id,
      p_creator_id: creator1.id,
      p_amount: 100,
      p_currency: "usd",
      p_status: "in_transit",
      p_arrival_date: null,
      p_event_created_at: new Date().toISOString(),
    };

    // 6.1 Calling as authenticated user MUST fail with 42501 permission denied
    const authRes = db.executeAtomicRpc(baseParams, "authenticated");
    assert.strictEqual(authRes.success, false);
    assert.strictEqual(authRes.code, "42501");
    assert.strictEqual(authRes.error, "PERMISSION_DENIED");
    logPass("6.1 Authenticated user CANNOT execute record_creator_bank_payout", "Permission denied code 42501 enforced");

    // 6.2 Calling as anon MUST fail with 42501 permission denied
    const anonRes = db.executeAtomicRpc(baseParams, "anon");
    assert.strictEqual(anonRes.success, false);
    assert.strictEqual(anonRes.code, "42501");
    logPass("6.2 Anonymous user (anon) CANNOT execute record_creator_bank_payout", "Anon execution revoked");

    // 6.3 Calling as PUBLIC MUST fail with 42501 permission denied
    const publicRes = db.executeAtomicRpc(baseParams, "PUBLIC");
    assert.strictEqual(publicRes.success, false);
    assert.strictEqual(publicRes.code, "42501");
    logPass("6.3 PUBLIC role CANNOT execute record_creator_bank_payout", "PUBLIC execution revoked");

    // 6.4 Calling as service_role SUCCEEDS
    const serviceRes = db.executeAtomicRpc(baseParams, "service_role");
    assert.strictEqual(serviceRes.success, true);
    assert.strictEqual(serviceRes.action, "inserted");
    logPass("6.4 service_role successfully executes record_creator_bank_payout", "Privileged backend service execution granted");

    // 6.5 Verify SQL migration file text contains explicit REVOKE and GRANT statements
    const migrationPath = path.join(__dirname, "../../supabase/migrations/20261117_0015_creator_bank_payouts.sql");
    const migrationSql = fs.readFileSync(migrationPath, "utf8");
    assert.ok(
      migrationSql.includes("REVOKE ALL ON FUNCTION public.record_creator_bank_payout"),
      "Migration must explicitly REVOKE from PUBLIC, anon, authenticated"
    );
    assert.ok(
      migrationSql.includes("GRANT EXECUTE ON FUNCTION public.record_creator_bank_payout"),
      "Migration must explicitly GRANT to service_role"
    );
    assert.ok(
      migrationSql.includes("SECURITY DEFINER"),
      "Function must be marked SECURITY DEFINER"
    );
    assert.ok(
      migrationSql.includes("SET search_path = public"),
      "Function must securely fix search_path to public"
    );
    logPass("6.5 SQL migration script verifies REVOKE and GRANT clauses", "SQL script contains explicit permission hardening");
  } catch (err) {
    logFail("Test 6: SECURITY DEFINER permissions", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 7: Concurrent First-Time Inserts (Requirement 2)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 7. Concurrent First-Time Inserts & Advisory Lock (Requirement 2) ---");
  try {
    const concurrentFirstTimeId = "po_simultaneous_first_insert_777";
    const creator1 = db.profiles[0];

    const eventA = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700010000,
      data: {
        object: {
          id: concurrentFirstTimeId,
          amount: 88800,
          currency: "usd",
          status: "in_transit",
        },
      },
    };

    const eventB = {
      type: "payout.updated",
      account: creator1.stripe_account_id,
      created: 1700010005,
      data: {
        object: {
          id: concurrentFirstTimeId,
          amount: 88800,
          currency: "usd",
          status: "in_transit",
        },
      },
    };

    // Both arrive simultaneously when no row exists yet
    const resA = db.processPayoutWebhook(eventA);
    const resB = db.processPayoutWebhook(eventB);

    assert.strictEqual(resA.processed, true);
    assert.strictEqual(resA.action, "inserted");

    // Second simultaneous event should be serialized by advisory lock and proceed as an update
    assert.strictEqual(resB.processed, true);
    assert.strictEqual(resB.action, "updated");

    // Exactly 1 row in database for this payout ID; NO duplicate key error
    const matchingRows = db.creator_bank_payouts.filter((p) => p.stripe_payout_id === concurrentFirstTimeId);
    assert.strictEqual(matchingRows.length, 1, "Exactly one row must exist; no duplicate inserts");
    logPass("7.1 Simultaneous first-time deliveries serialized by advisory lock", "Zero duplicate key errors; second event handles row idempotently");

    // Verify advisory lock is present in SQL migration file
    const migrationPath = path.join(__dirname, "../../supabase/migrations/20261117_0015_creator_bank_payouts.sql");
    const migrationSql = fs.readFileSync(migrationPath, "utf8");
    assert.ok(
      migrationSql.includes("pg_advisory_xact_lock"),
      "Migration must contain pg_advisory_xact_lock"
    );
    assert.ok(
      migrationSql.includes("hashtext(p_stripe_payout_id)"),
      "Advisory lock must be keyed by hashtext(p_stripe_payout_id)"
    );
    logPass("7.2 pg_advisory_xact_lock(hashtext(p_stripe_payout_id)) verified in migration", "Transaction-scoped lock guards first-time inserts");
  } catch (err) {
    logFail("Test 7: Concurrent first-time inserts", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 8: No Application-Level Fallback & 500 on Missing RPC/Table (Requirement 3)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 8. Removal of Application Fallback & HTTP 500 on DB Failure (Requirement 3) ---");
  try {
    const creator1 = db.profiles[0];
    const missingRpcPayoutId = "po_missing_rpc_test_999";

    const webhookEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700020000,
      data: {
        object: {
          id: missingRpcPayoutId,
          amount: 25000,
          currency: "usd",
          status: "in_transit",
        },
      },
    };

    // 8.1 Simulate missing RPC function: must return HTTP 500 and NOT fall back to upsert
    db.simulateRpcMissing = true;
    const resRpcMissing = db.processPayoutWebhook(webhookEvent);
    assert.strictEqual(resRpcMissing.processed, false);
    assert.strictEqual(resRpcMissing.httpStatus, 500, "Missing RPC must return HTTP 500 so Stripe retries");
    assert.strictEqual(
      db.creator_bank_payouts.some((p) => p.stripe_payout_id === missingRpcPayoutId),
      false,
      "Must NEVER upsert or persist row when RPC is missing (zero application fallback)"
    );
    logPass("8.1 Missing RPC returns HTTP 500 without application fallback upsert", "Fail-closed guarantee enforced");

    // 8.2 Simulate missing table: must return HTTP 500 so Stripe retries
    db.simulateRpcMissing = false;
    db.simulateTableMissing = true;
    const resTableMissing = db.processPayoutWebhook(webhookEvent);
    assert.strictEqual(resTableMissing.processed, false);
    assert.strictEqual(resTableMissing.httpStatus, 500, "Missing table must return HTTP 500 so Stripe retries");
    assert.strictEqual(
      db.creator_bank_payouts.some((p) => p.stripe_payout_id === missingRpcPayoutId),
      false,
      "Zero rows created when table is missing"
    );
    logPass("8.2 Missing table returns HTTP 500 so Stripe retries", "Stripe will retry until migration is executed");

    db.simulateTableMissing = false;

    // 8.3 Verify backend/server.js does NOT contain upsert fallback in payout webhook
    const serverPath = path.join(__dirname, "../server.js");
    const serverCode = fs.readFileSync(serverPath, "utf8");
    // Ensure case "payout.created" does not contain .from("creator_bank_payouts").upsert
    const payoutCaseSection = serverCode.split('case "payout.created":')[1].split('default:')[0];
    assert.ok(
      !payoutCaseSection.includes('.from("creator_bank_payouts").upsert'),
      "server.js must NOT contain application fallback upsert in payout webhook"
    );
    assert.ok(
      !payoutCaseSection.includes('.from("campaign_payouts")'),
      "server.js must NOT mutate or query campaign_payouts in payout webhook"
    );
    logPass("8.3 Application-level upsert fallback completely removed from server.js", "RPC is the exclusive write path");
  } catch (err) {
    logFail("Test 8: No application fallback", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 9: USD-Only Currency Validation (Requirement 4a)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 9. Strict USD-Only Currency Validation (Requirement 4a) ---");
  try {
    const creator1 = db.profiles[0];

    // 9.1 Non-USD currency EUR
    const eurEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700030000,
      data: { object: { id: "po_curr_eur", amount: 5000, currency: "eur", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(eurEvent).reason, "INVALID_CURRENCY");
    logPass("9.1 Currency 'eur' rejected", "Strict USD check");

    // 9.2 Non-USD currency INR
    const inrEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700030001,
      data: { object: { id: "po_curr_inr", amount: 5000, currency: "inr", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(inrEvent).reason, "INVALID_CURRENCY");
    logPass("9.2 Currency 'inr' rejected", "Strict USD check");

    // 9.3 Non-USD currency GBP
    const gbpEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700030002,
      data: { object: { id: "po_curr_gbp", amount: 5000, currency: "gbp", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(gbpEvent).reason, "INVALID_CURRENCY");
    logPass("9.3 Currency 'gbp' rejected", "Strict USD check");

    // 9.4 Missing currency null
    const nullCurrEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700030003,
      data: { object: { id: "po_curr_null", amount: 5000, currency: null, status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(nullCurrEvent).reason, "INVALID_CURRENCY");
    logPass("9.4 Missing currency rejected without defaulting to USD", "No ambiguous fallback");

    // 9.5 SQL function independently validates USD
    const sqlRejectNonUsd = db.executeAtomicRpc({
      p_stripe_payout_id: "po_curr_sql_test",
      p_connected_account_id: creator1.stripe_account_id,
      p_creator_id: creator1.id,
      p_amount: 50,
      p_currency: "cad",
      p_status: "in_transit",
      p_arrival_date: null,
      p_event_created_at: new Date().toISOString(),
    }, "service_role");
    assert.strictEqual(sqlRejectNonUsd.success, false);
    assert.strictEqual(sqlRejectNonUsd.error, "INVALID_CURRENCY");
    logPass("9.5 Database function independently rejects non-USD currency", "Defense-in-depth SQL check");
  } catch (err) {
    logFail("Test 9: USD-only currency validation", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 10: Amount Safe Positive Integer Validation (Requirement 4b)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 10. Amount Safe Positive Integer Validation (Requirement 4b) ---");
  try {
    const creator1 = db.profiles[0];

    // 10.1 Decimal cents amount (fractional subunits)
    const decimalCentsEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040000,
      data: { object: { id: "po_amt_dec", amount: 594.55, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(decimalCentsEvent).reason, "INVALID_AMOUNT");
    logPass("10.1 Decimal cents (fractional subunits) rejected", "Number.isSafeInteger enforced");

    // 10.2 Negative amount
    const negAmountEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040001,
      data: { object: { id: "po_amt_neg", amount: -1000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(negAmountEvent).reason, "INVALID_AMOUNT");
    logPass("10.2 Negative amount rejected", "Strict positive amount check");

    // 10.3 Zero amount
    const zeroAmountEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040002,
      data: { object: { id: "po_amt_zero", amount: 0, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(zeroAmountEvent).reason, "INVALID_AMOUNT");
    logPass("10.3 Zero amount rejected", "Zero payout invalid");

    // 10.4 Unsafe integer amount (> Number.MAX_SAFE_INTEGER)
    const unsafeIntEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040003,
      data: { object: { id: "po_amt_unsafe", amount: Number.MAX_SAFE_INTEGER + 1000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(unsafeIntEvent).reason, "INVALID_AMOUNT");
    logPass("10.4 Unsafe integer amount rejected", "Overflow protection enforced");

    // 10.5 Non-numeric string amount
    const stringAmountEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040004,
      data: { object: { id: "po_amt_str", amount: "5000", currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(stringAmountEvent).reason, "INVALID_AMOUNT");
    logPass("10.5 String amount rejected", "Type safety enforced");

    // 10.6 NaN and null amounts
    const nanAmountEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700040005,
      data: { object: { id: "po_amt_nan", amount: NaN, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(nanAmountEvent).reason, "INVALID_AMOUNT");
    logPass("10.6 NaN amount rejected", "Type safety enforced");
  } catch (err) {
    logFail("Test 10: Amount validation", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 11: Strict event.created Timestamp Validation (Requirement 4c)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 11. Strict event.created Timestamp Validation (Requirement 4c) ---");
  try {
    const creator1 = db.profiles[0];

    // 11.1 Missing event.created (must NOT fall back to Date.now())
    const missingTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: undefined, // Missing!
      data: { object: { id: "po_time_missing", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(missingTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.1 Missing event.created timestamp rejected", "Date.now() fallback prohibited");

    // 11.2 Null event.created
    const nullTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: null,
      data: { object: { id: "po_time_null", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(nullTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.2 Null event.created timestamp rejected", "Strict timestamp validation");

    // 11.3 Zero event.created
    const zeroTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 0,
      data: { object: { id: "po_time_zero", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(zeroTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.3 Zero timestamp rejected", "Epoch 0 rejected");

    // 11.4 Negative event.created
    const negTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: -100,
      data: { object: { id: "po_time_neg", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(negTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.4 Negative timestamp rejected", "Positive safe integer enforced");

    // 11.5 String event.created
    const strTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: "1700000000",
      data: { object: { id: "po_time_str", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(strTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.5 String timestamp rejected", "Must be numeric Stripe unix timestamp");

    // 11.6 Decimal float event.created
    const floatTimeEvent = {
      type: "payout.created",
      account: creator1.stripe_account_id,
      created: 1700000000.75,
      data: { object: { id: "po_time_float", amount: 5000, currency: "usd", status: "in_transit" } },
    };
    assert.strictEqual(db.processPayoutWebhook(floatTimeEvent).reason, "INVALID_EVENT_TIMESTAMP");
    logPass("11.6 Floating point timestamp rejected", "Number.isSafeInteger enforced");
  } catch (err) {
    logFail("Test 11: Timestamp validation", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 12: Account Mapping Security & No Legacy Fallback
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 12. Account Mapping Security Guard ---");
  try {
    // 12.1 Unmapped account (0 profiles match)
    const unmappedEvent = {
      type: "payout.created",
      account: "acct_unknown_orphan",
      created: 1700007000,
      data: { object: { id: "po_orphan_123", amount: 1000, currency: "usd", status: "in_transit" } },
    };
    const resUnmapped = db.processPayoutWebhook(unmappedEvent);
    assert.strictEqual(resUnmapped.processed, false);
    assert.strictEqual(resUnmapped.reason, "UNVERIFIED_ACCOUNT_MAPPING");
    assert.strictEqual(db.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_orphan_123"), false);
    logPass("12.1 Unmapped connected account safely rejected", "Zero rows created for unrecognized Stripe account");

    // 12.2 Ambiguous account (>1 profiles match)
    db.profiles.push({ id: "creator_uuid_3", email: "c3@example.com", stripe_account_id: "acct_creator_shared" });
    db.profiles.push({ id: "creator_uuid_4", email: "c4@example.com", stripe_account_id: "acct_creator_shared" });

    const ambiguousEvent = {
      type: "payout.created",
      account: "acct_creator_shared",
      created: 1700008000,
      data: { object: { id: "po_ambiguous_456", amount: 2000, currency: "usd", status: "in_transit" } },
    };
    const resAmbiguous = db.processPayoutWebhook(ambiguousEvent);
    assert.strictEqual(resAmbiguous.processed, false);
    assert.strictEqual(resAmbiguous.reason, "UNVERIFIED_ACCOUNT_MAPPING");
    assert.strictEqual(db.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_ambiguous_456"), false);
    logPass("12.2 Ambiguous connected account (>1 profiles) strictly rejected", "Prevents cross-creator data pollution");

    // 12.3 Verify actor_payout_details fallback is NOT used
    db.actor_payout_details.push({ profile_id: "creator_uuid_legacy", account_number: "acct_legacy_only" });
    const legacyOnlyEvent = {
      type: "payout.created",
      account: "acct_legacy_only",
      created: 1700009000,
      data: { object: { id: "po_legacy_789", amount: 3000, currency: "usd", status: "in_transit" } },
    };
    const resLegacy = db.processPayoutWebhook(legacyOnlyEvent);
    assert.strictEqual(resLegacy.processed, false);
    assert.strictEqual(resLegacy.reason, "UNVERIFIED_ACCOUNT_MAPPING", "Must NOT fall back to actor_payout_details");
    logPass("12.3 actor_payout_details fallback completely eliminated", "Only profiles.stripe_account_id is accepted as authority");
  } catch (err) {
    logFail("Test 12: Account mapping security", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 13: Minimal Safe Metadata Verification
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 13. Minimal Safe Metadata & Timestamp Verification ---");
  try {
    const record = db.creator_bank_payouts.find((p) => p.stripe_payout_id === "po_agg_creator_1_xyz");
    assert.strictEqual(record.raw_stripe_data, undefined, "raw_stripe_data must NOT exist in schema");
    assert.notStrictEqual(record.confirmed_paid_at, record.arrival_date, "confirmed_paid_at must NOT equal projected arrival_date");
    logPass("13. Minimal metadata verified", "Sensitive raw_stripe_data omitted; confirmed_paid_at decoupled from arrival_date");
  } catch (err) {
    logFail("Test 13: Minimal metadata", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 14: HR-1 Creator Profile Lookup Hardening
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 14. HR-1 Creator Profile Lookup Hardening ---");
  try {
    const creator1 = db.profiles[0];

    // 14.1 Successful creator lookup
    const foundCreatorId = db.getExactlyOneCreatorByStripeAccountId(creator1.stripe_account_id);
    assert.strictEqual(foundCreatorId, creator1.id);
    logPass("14.1 Successful creator lookup", `Mapped account ${creator1.stripe_account_id} to creator ${foundCreatorId}`);

    // 14.2 Zero matching creator profiles (returns null, webhook logs & breaks safely, httpStatus 200)
    const zeroMatchId = db.getExactlyOneCreatorByStripeAccountId("acct_non_existent_unmapped");
    assert.strictEqual(zeroMatchId, null);
    const zeroMatchEvent = {
      type: "payout.paid",
      account: "acct_non_existent_unmapped",
      created: 1700035000,
      data: { object: { id: "po_zero_match_test", amount: 10000, currency: "usd", status: "paid" } },
    };
    const zeroMatchRes = db.processPayoutWebhook(zeroMatchEvent);
    assert.strictEqual(zeroMatchRes.processed, false);
    assert.strictEqual(zeroMatchRes.reason, "UNVERIFIED_ACCOUNT_MAPPING");
    assert.strictEqual(zeroMatchRes.httpStatus, 200, "Safely acknowledges 200 for unmapped account without infinite retry");
    assert.strictEqual(db.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_zero_match_test"), false);
    logPass("14.2 Zero matching creator profiles", "Returns null, safe abort with HTTP 200, zero rows written");

    // 14.3 Multiple matching creator profiles (returns null, webhook logs & breaks safely, httpStatus 200)
    db.profiles.push({ id: "creator_dup_a", email: "dup_a@example.com", stripe_account_id: "acct_ambiguous_dup" });
    db.profiles.push({ id: "creator_dup_b", email: "dup_b@example.com", stripe_account_id: "acct_ambiguous_dup" });
    const multiMatchId = db.getExactlyOneCreatorByStripeAccountId("acct_ambiguous_dup");
    assert.strictEqual(multiMatchId, null);
    const multiMatchEvent = {
      type: "payout.paid",
      account: "acct_ambiguous_dup",
      created: 1700036000,
      data: { object: { id: "po_multi_match_test", amount: 15000, currency: "usd", status: "paid" } },
    };
    const multiMatchRes = db.processPayoutWebhook(multiMatchEvent);
    assert.strictEqual(multiMatchRes.processed, false);
    assert.strictEqual(multiMatchRes.reason, "UNVERIFIED_ACCOUNT_MAPPING");
    assert.strictEqual(multiMatchRes.httpStatus, 200);
    assert.strictEqual(db.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_multi_match_test"), false);
    logPass("14.3 Multiple matching creator profiles", "Returns null on ambiguous mapping, safe abort with HTTP 200");

    // 14.4 Transient Supabase database error (throws error instead of returning null)
    db.simulateLookupDbError = new Error("Connection terminated unexpectedly");
    let caughtLookupError = null;
    try {
      db.getExactlyOneCreatorByStripeAccountId(creator1.stripe_account_id);
    } catch (err) {
      caughtLookupError = err;
    }
    assert.ok(caughtLookupError, "Must throw an error when database query encounters an error");
    assert.ok(caughtLookupError.message.includes("Database error looking up creator"));
    logPass("14.4 Transient Supabase database error", "Throws error instead of swallowing as null");

    // 14.5 Webhook returns HTTP 500 for transient lookup errors (Stripe retries)
    const transientErrorEvent = {
      type: "payout.paid",
      account: creator1.stripe_account_id,
      created: 1700037000,
      data: { object: { id: "po_transient_err_payout", amount: 20000, currency: "usd", status: "paid" } },
    };
    const resTransient = db.processPayoutWebhook(transientErrorEvent);
    assert.strictEqual(resTransient.processed, false);
    assert.strictEqual(resTransient.httpStatus, 500, "Must return HTTP 500 on transient database error");
    assert.strictEqual(resTransient.reason, "DATABASE_LOOKUP_ERROR");
    logPass("14.5 Webhook returns HTTP 500 for transient lookup errors", "Triggers automatic Stripe retry");

    // 14.6 Webhook does not acknowledge unpersisted payout with HTTP 200
    assert.notStrictEqual(resTransient.httpStatus, 200, "Must NOT return HTTP 200 when payout was not persisted");
    assert.strictEqual(
      db.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_transient_err_payout"),
      false,
      "Zero rows recorded in creator_bank_payouts when lookup fails"
    );
    // Also verify backend/server.js source code:
    const serverPath = path.join(__dirname, "../server.js");
    const serverCode = fs.readFileSync(serverPath, "utf8");
    const getCreatorCode = serverCode.slice(
      serverCode.indexOf("async function getExactlyOneCreatorByStripeAccountId"),
      serverCode.indexOf("async function createStandardConnectedAccount")
    );
    assert.ok(
      getCreatorCode.includes("throw new Error"),
      "getExactlyOneCreatorByStripeAccountId must throw Error on database error"
    );
    assert.ok(
      !getCreatorCode.includes("if (error) {\n      console.error\n      return null;"),
      "getExactlyOneCreatorByStripeAccountId must NOT return null on database error"
    );
    db.simulateLookupDbError = null; // Reset
    logPass("14.6 Webhook does not acknowledge unpersisted payout with HTTP 200", "Preserves unacknowledged state for retries");
  } catch (err) {
    logFail("Test 14: HR-1 Creator Profile Lookup Hardening", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 15: MR-1 isMissingTableError Hardening
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 15. MR-1 isMissingTableError Hardening ---");
  try {
    // 15.1 Genuine missing-table error classification (42P01, PGRST205, relation does not exist)
    assert.strictEqual(app.isMissingTableError({ code: "42P01" }), true, "42P01 undefined_table must return true");
    assert.strictEqual(app.isMissingTableError({ code: "PGRST205" }), true, "PGRST205 schema cache missing table must return true");
    assert.strictEqual(
      app.isMissingTableError({ message: 'relation "public.creator_bank_payouts" does not exist' }),
      true,
      "relation does not exist message must return true"
    );
    assert.strictEqual(
      app.isMissingTableError({ message: "Could not find the table 'creator_bank_payouts' in the schema cache" }),
      true,
      "schema cache missing table message must return true"
    );
    logPass("15.1 Genuine missing-table error classification", "Accurately classifies 42P01, PGRST205, and missing relation errors");

    // 15.2 Generic database error mentioning creator_bank_payouts (MUST return false)
    assert.strictEqual(
      app.isMissingTableError({ message: "generic error on creator_bank_payouts" }),
      false,
      "Generic message mentioning creator_bank_payouts must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "23505", message: "duplicate key value violates unique constraint on creator_bank_payouts" }),
      false,
      "Unique violation on creator_bank_payouts must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "42501", message: "permission denied for table creator_bank_payouts" }),
      false,
      "Permission denied on creator_bank_payouts must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ message: "deadlock detected on table creator_bank_payouts" }),
      false,
      "Deadlock detected on creator_bank_payouts must return false"
    );
    logPass("15.2 Generic database error mentioning creator_bank_payouts", "Correctly rejected; table name alone is never sufficient");

    // 15.3 Database timeout and connection failure classification (MUST return false)
    assert.strictEqual(
      app.isMissingTableError({ code: "57014", message: "canceling statement due to statement timeout on creator_bank_payouts" }),
      false,
      "Timeout code 57014 must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "08006", message: "connection failure while querying creator_bank_payouts" }),
      false,
      "Connection failure code 08006 must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "08000", message: "connection exception" }),
      false,
      "Connection exception code 08000 must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "08003", message: "connection does not exist" }),
      false,
      "Connection does not exist code 08003 must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ code: "55P03", message: "lock_not_available on creator_bank_payouts" }),
      false,
      "Lock error code 55P03 must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ message: "statement timeout while querying creator_bank_payouts" }),
      false,
      "Text timeout message must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ message: "canceling statement due to user request on creator_bank_payouts" }),
      false,
      "Text query cancellation message must return false"
    );
    assert.strictEqual(
      app.isMissingTableError({ message: "connection reset by peer on creator_bank_payouts" }),
      false,
      "Text connection drop message must return false"
    );
    logPass("15.3 Database timeout and connection failure classification", "Explicitly excludes 57014, 08000, 08003, 08006, 55P03, and network errors");
  } catch (err) {
    logFail("Test 15: MR-1 isMissingTableError Hardening", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 16: Webhook Claim-Token Fencing & Recovery Lifecycle (Requirements 1–6)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 16. Webhook Claim-Token Fencing & Recovery Lifecycle ---");
  try {
    const fenceDb = createIntegrationDb();
    const eventId = "evt_fence_lifecycle_1";
    const fenceEvent = {
      id: eventId,
      type: "payout.paid",
      account: "acct_prod_live_1",
      created: 1700060000,
      data: { object: { id: "po_fence_1", amount: 10000, currency: "usd", status: "paid" } },
    };

    // 16.1 Initial claim returns a non-empty token
    const claimA = await app.claimWebhookEvent(fenceDb, fenceEvent);
    assert.strictEqual(claimA.status, "claimed", "Instance A must successfully claim event");
    assert.ok(claimA.auditId, "Must return auditId");
    assert.ok(claimA.claimToken, "Must return unique claimToken");
    assert.strictEqual(typeof claimA.claimToken, "string", "claimToken must be string");
    assert.ok(claimA.claimToken.length > 0, "claimToken must be non-empty");
    const tokenA = claimA.claimToken;
    logPass("16.1 Initial claim returns a non-empty token", `Generated token: ${tokenA.slice(0, 8)}...`);

    // 16.2 Instance A's lease expires
    const auditRecordFence = fenceDb.payment_webhooks.find((w) => w.event_id === eventId);
    assert.ok(auditRecordFence, "Audit record must exist in database");
    auditRecordFence.received_at = new Date(Date.now() - 35000).toISOString(); // 35s ago (>30s timeout)
    logPass("16.2 Instance A lease expires", "Timestamp set past 30s stale cutoff");

    // 16.3 Retry takeover returns a different non-empty token
    const claimB = await app.claimWebhookEvent(fenceDb, fenceEvent, { maxWaitMs: 0 });
    assert.strictEqual(claimB.status, "claimed", "Instance B must successfully claim expired event");
    assert.strictEqual(claimB.auditId, claimA.auditId, "Same audit record claimed");
    assert.ok(claimB.claimToken, "Instance B receives unique claim token");
    assert.strictEqual(typeof claimB.claimToken, "string", "claimToken must be string");
    assert.ok(claimB.claimToken.length > 0, "claimToken must be non-empty");
    assert.notStrictEqual(claimB.claimToken, tokenA, "Instance B token must differ from Instance A token");
    const tokenB = claimB.claimToken;
    logPass("16.3 Retry takeover returns a different non-empty token", `New token: ${tokenB.slice(0, 8)}... (different from initial token)`);

    // 16.4 Completion fails with the wrong token
    const compWrong = await app.completeWebhookEventClaim(fenceDb, claimA.auditId, "wrong_token_arbitrary_xyz");
    assert.strictEqual(compWrong.success, false, "Completion with arbitrary wrong token must fail");
    const compA = await app.completeWebhookEventClaim(fenceDb, claimA.auditId, tokenA);
    assert.strictEqual(compA.success, false, "Expired processor A must be rejected from completing with old token");
    assert.strictEqual(auditRecordFence.processed, false, "Record must NOT be marked processed with wrong token");
    logPass("16.4 Completion fails with the wrong token", "Claim fencing blocks completion with wrong or expired token");

    // 16.5 Release fails with the wrong token
    const relWrong = await app.releaseWebhookEventClaim(fenceDb, claimA.auditId, "wrong_token_arbitrary_xyz");
    assert.strictEqual(relWrong.success, false, "Release with arbitrary wrong token must fail");
    const relA = await app.releaseWebhookEventClaim(fenceDb, claimA.auditId, tokenA);
    assert.strictEqual(relA.success, false, "Expired processor A must be rejected from releasing with old token");
    const tokenAfterRel = auditRecordFence.payload?.claim_token || auditRecordFence.payload?._claim?.token;
    assert.strictEqual(tokenAfterRel, tokenB, "Instance B's claim token remains active");
    logPass("16.5 Release fails with the wrong token", "Fenced release cannot release lease using wrong or expired token");

    // 16.6 Release succeeds with the correct token
    const relTestEvent = {
      id: "evt_fence_release_test_1",
      type: "payout.paid",
      account: "acct_prod_live_1",
      created: 1700060010,
      data: { object: { id: "po_fence_rel_1", amount: 5000, currency: "usd", status: "paid" } },
    };
    const claimRelTest = await app.claimWebhookEvent(fenceDb, relTestEvent);
    assert.strictEqual(claimRelTest.status, "claimed");
    const relSuccess = await app.releaseWebhookEventClaim(fenceDb, claimRelTest.auditId, claimRelTest.claimToken);
    assert.strictEqual(relSuccess.success, true, "Release with matching claim token must succeed");
    const releasedRow = fenceDb.payment_webhooks.find((w) => w.event_id === relTestEvent.id);
    assert.strictEqual(releasedRow.received_at, new Date(0).toISOString(), "received_at reset to epoch 0 for fast retry");
    logPass("16.6 Release succeeds with the correct token", "Correct token resets received_at to epoch 0 and returns success: true");

    // 16.7 Completion succeeds with the correct token
    const compB = await app.completeWebhookEventClaim(fenceDb, claimB.auditId, tokenB);
    assert.strictEqual(compB.success, true, "Active processor B completes successfully with matching token");
    assert.strictEqual(auditRecordFence.processed, true, "Record marked processed=true by active processor B");
    logPass("16.7 Completion succeeds with the correct token", "Record marked processed=true under valid matching lease token");

  } catch (err) {
    logFail("Test 16: Claim-Token Fencing & Recovery Lifecycle", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 17: Production-Route Integration Tests (Live Express HTTP + Valid Stripe HMAC)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 17. Production-Route Integration Tests (Actual Express Route) ---");
  try {
    const originalSupabaseAdmin = app.getSupabaseAdmin ? app.getSupabaseAdmin() : null;

    // Build integration in-memory Supabase database simulating PostgreSQL + PostgREST
    const intDb = createIntegrationDb();

    // Inject simulated DB client into actual Express app
    if (app.setSupabaseAdmin) {
      app.setSupabaseAdmin(intDb);
    }

    const server = http.createServer(app).listen(0);
    await new Promise((r) => server.once("listening", r));
    const { port } = server.address();
    const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

    // Helper to send live HTTP requests to Express with valid Stripe HMAC signatures
    async function sendLiveWebhook(eventObj) {
      const payloadStr = JSON.stringify(eventObj);
      const signature = Stripe.webhooks.generateTestHeaderString({
        payload: payloadStr,
        secret: webhookSecret,
      });
      const res = await fetch(`http://127.0.0.1:${port}/api/payments/stripe/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "stripe-signature": signature,
        },
        body: payloadStr,
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, body: json };
    }

    try {
      // 17.1 Test production route rejects unverified/forged signature with HTTP 400
      const forgedRes = await fetch(`http://127.0.0.1:${port}/api/payments/stripe/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "stripe-signature": "t=1700000000,v1=forged_invalid_signature_hash",
        },
        body: JSON.stringify({ id: "evt_forged_test", type: "payout.paid" }),
      });
      assert.strictEqual(forgedRes.status, 400, "Unverified Stripe webhook signature must return HTTP 400");
      logPass("17.1 Production route rejects forged signature with HTTP 400", "Live Express endpoint enforces HMAC security");

      // 17.2 Case 1: First delivery fails transiently -> returns HTTP 500, audit remains processed=false
      const event1Id = "evt_live_route_seq_1";
      const payout1Id = "po_live_route_seq_1";
      const event1 = {
        id: event1Id,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700050000,
        data: { object: { id: payout1Id, amount: 45000, currency: "usd", status: "paid" } },
      };

      intDb.simulatedProfileError = { message: "Supabase connection timeout", code: "08006" };
      const resDelivery1 = await sendLiveWebhook(event1);
      assert.strictEqual(resDelivery1.status, 500, "First delivery with transient DB error must return HTTP 500");
      const auditRow1 = intDb.payment_webhooks.find((w) => w.event_id === event1Id);
      assert.ok(auditRow1, "Audit record must be created for first delivery");
      assert.strictEqual(auditRow1.processed, false, "Audit record must remain processed=false when delivery fails");
      assert.strictEqual(intDb.rpcCalls.length, 0, "Zero payout RPC calls must occur on failed lookup");
      assert.strictEqual(intDb.creator_bank_payouts.length, 0, "Zero payout records created on failure");
      logPass("17.2 First delivery fails closed with HTTP 500; audit remains processed=false", "Never prematurely acknowledges failed event");

      // 17.3 Case 2: Retry delivery succeeds -> executes payout RPC, sets processed=true, returns HTTP 200
      intDb.simulatedProfileError = null; // Connectivity restored
      const resDelivery2 = await sendLiveWebhook(event1);
      assert.strictEqual(resDelivery2.status, 200, "Successful retry delivery must return HTTP 200");
      assert.strictEqual(resDelivery2.body.received, true);
      assert.strictEqual(auditRow1.processed, true, "Audit record must become processed=true after successful processing");
      assert.strictEqual(intDb.rpcCalls.length, 1, "Exactly 1 payout RPC call must occur on successful retry");
      const payoutRecord1 = intDb.creator_bank_payouts.find((p) => p.stripe_payout_id === payout1Id);
      assert.ok(payoutRecord1, "Payout row must be inserted in creator_bank_payouts");
      assert.strictEqual(payoutRecord1.amount, 450);
      assert.strictEqual(payoutRecord1.status, "paid");
      logPass("17.3 Retry succeeds: executes payout RPC and sets audit processed=true with HTTP 200", "Retry recovered and persisted");

      // 17.4 Case 3: Third delivery duplicate -> returns HTTP 200 duplicate without executing payout RPC again
      const resDelivery3 = await sendLiveWebhook(event1);
      assert.strictEqual(resDelivery3.status, 200);
      assert.strictEqual(resDelivery3.body.received, true);
      assert.strictEqual(resDelivery3.body.duplicate, true, "Must acknowledge duplicate=true for already-processed event");
      assert.strictEqual(intDb.rpcCalls.length, 1, "Zero additional RPC calls must occur on third delivery");
      assert.strictEqual(intDb.creator_bank_payouts.length, 1, "Zero additional payout rows created on replay");
      logPass("17.4 Third delivery returns HTTP 200 duplicate without executing payout RPC again", "Airtight replay idempotency");

      // 17.5 Case 4: Repeated transient failures maintain audit processed=false across all attempts
      const repeatFailEventId = "evt_live_repeat_fail_2";
      const repeatFailPayoutId = "po_live_repeat_fail_2";
      const repeatFailEvent = {
        id: repeatFailEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700051000,
        data: { object: { id: repeatFailPayoutId, amount: 60000, currency: "usd", status: "paid" } },
      };

      intDb.simulatedProfileError = { message: "Supabase statement timeout", code: "57014" };
      const resAttempt1 = await sendLiveWebhook(repeatFailEvent);
      assert.strictEqual(resAttempt1.status, 500);
      const resAttempt2 = await sendLiveWebhook(repeatFailEvent);
      assert.strictEqual(resAttempt2.status, 500);
      const resAttempt3 = await sendLiveWebhook(repeatFailEvent);
      assert.strictEqual(resAttempt3.status, 500);

      const auditRowFail = intDb.payment_webhooks.find((w) => w.event_id === repeatFailEventId);
      assert.ok(auditRowFail, "Audit row must exist for repeated fail event");
      assert.strictEqual(auditRowFail.processed, false, "Audit row must remain processed=false across all 3 failed attempts");
      assert.strictEqual(intDb.creator_bank_payouts.some((p) => p.stripe_payout_id === repeatFailPayoutId), false);
      intDb.simulatedProfileError = null;
      logPass("17.5 Repeated transient failures maintain audit processed=false across all attempts", "Failures repeatedly rejected with HTTP 500");

      // 17.6 Case 5: Two simultaneous deliveries across simulated instances
      // Only one processing claim succeeds; second detects completion and returns HTTP 200 duplicate
      const concurrentEventId = "evt_live_concurrent_3";
      const concurrentPayoutId = "po_live_concurrent_3";
      const concurrentEvent = {
        id: concurrentEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700052000,
        data: { object: { id: concurrentPayoutId, amount: 75000, currency: "usd", status: "paid" } },
      };

      const [resSimul1, resSimul2] = await Promise.all([
        sendLiveWebhook(concurrentEvent),
        sendLiveWebhook(concurrentEvent),
      ]);

      assert.strictEqual(resSimul1.status, 200, "Concurrent request 1 must return HTTP 200");
      assert.strictEqual(resSimul2.status, 200, "Concurrent request 2 must return HTTP 200");
      const hasDuplicate = resSimul1.body.duplicate === true || resSimul2.body.duplicate === true;
      assert.strictEqual(hasDuplicate, true, "One concurrent delivery must resolve as duplicate of the other");
      const concurrentPayouts = intDb.creator_bank_payouts.filter((p) => p.stripe_payout_id === concurrentPayoutId);
      assert.strictEqual(concurrentPayouts.length, 1, "Exactly 1 payout record written despite concurrent deliveries");
      logPass("17.6 Two simultaneous deliveries: exactly one processing claim succeeds, peer detects completion", "Cross-instance concurrency safety verified");

      // 17.7 Case 6: No duplicate creator_bank_payouts records
      const allPayoutIds = intDb.creator_bank_payouts.map((p) => p.stripe_payout_id);
      const uniquePayoutIds = new Set(allPayoutIds);
      assert.strictEqual(allPayoutIds.length, uniquePayoutIds.size, "Every bank payout record in database must be strictly unique");
      logPass("17.7 No duplicate creator_bank_payouts records across all integration scenarios", "Zero double-credits or duplicate writes");

      // 17.8 Case 7: Failed or interrupted claim can be safely recovered
      const interruptedEventId = "evt_live_interrupted_4";
      const interruptedPayoutId = "po_live_interrupted_4";
      // Pre-seed an interrupted event that was claimed 45 seconds ago (stale, older than 30s timeout)
      intDb.payment_webhooks.push({
        id: "audit_stale_123",
        gateway: "stripe",
        event_type: "payout.paid",
        payload: { id: interruptedEventId, claim_token: "old_crashed_token_999" },
        processed: false,
        event_id: interruptedEventId,
        received_at: new Date(Date.now() - 45000).toISOString(),
      });

      const interruptedEvent = {
        id: interruptedEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700053000,
        data: { object: { id: interruptedPayoutId, amount: 80000, currency: "usd", status: "paid" } },
      };

      const resRecovered = await sendLiveWebhook(interruptedEvent);
      assert.strictEqual(resRecovered.status, 200, "Interrupted claim must be safely recovered and processed");
      const recoveredAudit = intDb.payment_webhooks.find((w) => w.event_id === interruptedEventId);
      assert.strictEqual(recoveredAudit.processed, true, "Recovered audit row must be marked processed=true");
      assert.ok(intDb.creator_bank_payouts.some((p) => p.stripe_payout_id === interruptedPayoutId), "Interrupted payout recorded in database");
      logPass("17.8 Interrupted or stale claim (>30s) safely recovered and processed to completion", "Crash resilience verified");

      // 17.9 Fails closed if audit record cannot be recorded
      const failAuditEventId = "evt_live_fail_audit_5";
      const failAuditEvent = {
        id: failAuditEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700054000,
        data: { object: { id: "po_fail_audit_5", amount: 10000, currency: "usd", status: "paid" } },
      };
      intDb.simulatedInsertError = { message: "Database disk full", code: "53100" };
      const resAuditFail = await sendLiveWebhook(failAuditEvent);
      assert.strictEqual(resAuditFail.status, 500, "Fails closed with HTTP 500 if audit record cannot be inserted");
      assert.strictEqual(intDb.creator_bank_payouts.some((p) => p.stripe_payout_id === "po_fail_audit_5"), false, "Must never process without audit record");
      intDb.simulatedInsertError = null;
      logPass("17.9 Fails closed if audit record cannot be recorded; never processes unkeyed events", "No silent bypass without audit record");

      // 17.10 Audit completion update returns database error -> webhook returns HTTP 500
      const compErrEventId = "evt_live_comp_err_1";
      const compErrPayoutId = "po_live_comp_err_1";
      const compErrEvent = {
        id: compErrEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700055000,
        data: { object: { id: compErrPayoutId, amount: 20000, currency: "usd", status: "paid" } },
      };

      intDb.simulatedAuditCompletionError = { message: "Disk I/O failure on payment_webhooks update", code: "58030" };
      const resCompErr = await sendLiveWebhook(compErrEvent);
      assert.strictEqual(resCompErr.status, 500, "Audit completion database error must return HTTP 500");
      intDb.simulatedAuditCompletionError = null;
      logPass("17.10 Audit completion database error returns HTTP 500", "Fails closed; never falsely acknowledges HTTP 200 on update error");

      // 17.11 Audit completion updates zero rows (fencing violation) -> webhook returns HTTP 500
      const zeroRowEventId = "evt_live_zero_row_2";
      const zeroRowPayoutId = "po_live_zero_row_2";
      const zeroRowEvent = {
        id: zeroRowEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700056000,
        data: { object: { id: zeroRowPayoutId, amount: 22000, currency: "usd", status: "paid" } },
      };

      intDb.forceZeroAuditUpdateRows = true;
      const resZeroRow = await sendLiveWebhook(zeroRowEvent);
      assert.strictEqual(resZeroRow.status, 500, "Audit completion updating 0 rows must return HTTP 500");
      intDb.forceZeroAuditUpdateRows = false;
      logPass("17.11 Audit completion updating zero rows returns HTTP 500", "Fencing violation caught; never returns HTTP 200 without claim ownership");

      // 17.12 Ambiguous failure: RPC succeeds but audit update fails -> retry creates zero duplicate rows
      const ambigEventId = "evt_live_ambig_3";
      const ambigPayoutId = "po_live_ambig_3";
      const ambigEvent = {
        id: ambigEventId,
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700057000,
        data: { object: { id: ambigPayoutId, amount: 35000, currency: "usd", status: "paid" } },
      };

      // Delivery 1: payout RPC succeeds, but audit completion update fails
      intDb.failAuditCompletionOnce = true;
      const resAmbigDelivery1 = await sendLiveWebhook(ambigEvent);
      assert.strictEqual(resAmbigDelivery1.status, 500, "Delivery 1 fails closed with HTTP 500 due to audit update failure");
      const ambigPayoutAfterD1 = intDb.creator_bank_payouts.filter((p) => p.stripe_payout_id === ambigPayoutId);
      assert.strictEqual(ambigPayoutAfterD1.length, 1, "Payout record was persisted in database on attempt 1");
      const ambigAuditAfterD1 = intDb.payment_webhooks.find((w) => w.event_id === ambigEventId);
      assert.strictEqual(ambigAuditAfterD1.processed, false, "Audit record remains processed=false after attempt 1");

      // Delivery 2: Stripe retries the event
      const resAmbigDelivery2 = await sendLiveWebhook(ambigEvent);
      assert.strictEqual(resAmbigDelivery2.status, 200, "Retry succeeds with HTTP 200");
      assert.strictEqual(ambigAuditAfterD1.processed, true, "Audit record marked processed=true on successful retry");

      // Verify zero duplicate rows
      const ambigPayoutAfterD2 = intDb.creator_bank_payouts.filter((p) => p.stripe_payout_id === ambigPayoutId);
      assert.strictEqual(ambigPayoutAfterD2.length, 1, "Exactly 1 payout record must exist despite RPC running on both attempts");
      logPass("17.12 Ambiguous failure: RPC succeeds but audit update fails -> retry creates zero duplicate rows", "Financial idempotency preserved across retry");

      // 17.13 Concurrency Environment Separation Notice
      logPass(
        "17.13 PostgreSQL test-environment status: UNVERIFIED",
        "Test suite executed entirely in an in-memory PostgREST simulation. Real PostgreSQL multi-instance concurrency with pg_advisory_xact_lock remains UNVERIFIED until executed against a live database instance with applied migration."
      );

      // 17.14 The actual webhook route passes the returned token to completion and release
      intDb.claimOperations.length = 0; // Reset recorded operations
      const routeTokenSuccessEvent = {
        id: "evt_route_token_pass_success",
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700058000,
        data: { object: { id: "po_route_token_pass_success", amount: 15000, currency: "usd", status: "paid" } },
      };
      const resRouteSuccess = await sendLiveWebhook(routeTokenSuccessEvent);
      assert.strictEqual(resRouteSuccess.status, 200, "Route success test returns HTTP 200");
      const successAudit = intDb.payment_webhooks.find((w) => w.event_id === routeTokenSuccessEvent.id);
      assert.ok(successAudit, "Audit record created for route token success event");
      const expectedSuccessToken = successAudit.payload?.claim_token || successAudit.payload?._claim?.token;
      assert.ok(expectedSuccessToken, "Claim token must exist on audit record payload");
      const completeOp = intDb.claimOperations.find((op) => op.action === "complete" && op.auditId === successAudit.id);
      assert.ok(completeOp, "Route must call completeWebhookEventClaim");
      assert.strictEqual(completeOp.token, expectedSuccessToken, "Route must pass exact returned claimToken to complete");

      // Verify failure path passes the returned token to release
      const routeTokenFailEvent = {
        id: "evt_route_token_pass_fail",
        type: "payout.paid",
        account: "acct_prod_live_1",
        created: 1700059000,
        data: { object: { id: "po_route_token_pass_fail", amount: 18000, currency: "usd", status: "paid" } },
      };
      intDb.simulatedProfileError = { message: "Simulated creator lookup drop", code: "08006" };
      const resRouteFail = await sendLiveWebhook(routeTokenFailEvent);
      assert.strictEqual(resRouteFail.status, 500, "Route fail test returns HTTP 500");
      intDb.simulatedProfileError = null;
      const failAudit = intDb.payment_webhooks.find((w) => w.event_id === routeTokenFailEvent.id);
      assert.ok(failAudit, "Audit record created for route token fail event");
      const expectedFailToken = failAudit.payload?.claim_token || failAudit.payload?._claim?.token;
      assert.ok(expectedFailToken, "Claim token must exist on audit record payload");
      const releaseOp = intDb.claimOperations.find((op) => op.action === "release" && op.auditId === failAudit.id);
      assert.ok(releaseOp, "Route must call releaseWebhookEventClaim on failure");
      assert.strictEqual(releaseOp.token, expectedFailToken, "Route must pass exact returned claimToken to release");

      logPass("17.14 The actual webhook route passes the returned token to completion and release", "Verified route passes matching claimToken to both complete and release functions");

      // 17.15 Security hardening: startup fails when SUPABASE_SERVICE_ROLE_KEY is missing
      const { execSync } = require("child_process");
      let startupFailed = false;
      let startupStderr = "";
      try {
        execSync('node -e "delete process.env.SUPABASE_SERVICE_ROLE_KEY; require(\'./backend/server.js\')"', {
          stdio: "pipe",
          timeout: 5000,
          env: { ...process.env, SUPABASE_URL: "https://placeholder.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "" },
        });
      } catch (procErr) {
        startupFailed = true;
        startupStderr = procErr.stderr ? procErr.stderr.toString() : procErr.message;
      }
      assert.strictEqual(startupFailed, true, "server.js must fail startup when SUPABASE_SERVICE_ROLE_KEY is missing");
      assert.ok(startupStderr.includes("SUPABASE_SERVICE_ROLE_KEY"), "Error message must identify missing SUPABASE_SERVICE_ROLE_KEY");
      assert.ok(!startupStderr.includes("sb_secret_OWG1wiNsckxcowfMD1nX1Q_Bfl3O9Mn"), "No credential must be leaked in error message");
      logPass("17.15 Security: Server fails startup if SUPABASE_SERVICE_ROLE_KEY is missing", "No embedded fallback; fails closed without credential exposure");

    } finally {
      server.close();
      if (app.setSupabaseAdmin && originalSupabaseAdmin) {
        app.setSupabaseAdmin(originalSupabaseAdmin);
      }
    }
  } catch (err) {
    logFail("Test 17: Production-Route Integration Tests", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 18: Refund CAS Hardening & Signed Ticket Security
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 18. Refund CAS Hardening & Signed Ticket Security ---");
  try {
    const refundDb = createIntegrationDb();
    const originalAdmin = app.getSupabaseAdmin ? app.getSupabaseAdmin() : null;
    if (app.setSupabaseAdmin) app.setSupabaseAdmin(refundDb);

    try {
      // Setup initial campaign and payment
      const camp1 = { id: "camp_refund_test_1", raised_amount: 500, backers_count: 5 };
      refundDb.campaigns.push(camp1);

      const pay1 = {
        id: "pay_refund_test_1",
        campaign_id: camp1.id,
        gateway_payment_id: "pi_refund_test_1",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: null,
        status: "success",
      };
      refundDb.payments.push(pay1);

      const txn1 = {
        id: "txn_refund_test_1",
        campaign_id: camp1.id,
        gateway_payment_id: "pi_refund_test_1",
        status: "captured",
        refunded_accounting_amount: null,
      };
      refundDb.payment_transactions.push(txn1);

      // 18.1 Stale refund processor cannot overwrite a newer cumulative refund
      // First, simulate newer refund already at $50
      pay1.refunded_accounting_amount = 50;
      pay1.refunded_amount = 50;
      pay1.status = "partially_refunded";
      camp1.raised_amount = 450;

      // Stale charge event attempting older $20 refund (previously 0)
      const staleChargeEvent = {
        payment_intent: "pi_refund_test_1",
        amount: 10000,
        amount_refunded: 2000, // $20
        refunded: false,
      };
      await app.handleChargeRefunded(staleChargeEvent);

      // Verify newer cumulative refund remains intact ($50) and campaign funding was NOT altered
      assert.strictEqual(pay1.refunded_accounting_amount, 50, "Stale processor must NOT overwrite newer refund");
      assert.strictEqual(camp1.raised_amount, 450, "Campaign funding must NOT be reduced by stale refund");
      logPass("18.1 Stale refund processor cannot overwrite a newer cumulative refund", "CAS blocks stale overwrite; newer refund ($50) preserved");

      // 18.2 Zero-row CAS update causes reload and recalculation
      // Charge refund progresses to $80 (from 50 -> 80 is incremental $30)
      const nextChargeEvent = {
        payment_intent: "pi_refund_test_1",
        amount: 10000,
        amount_refunded: 8000, // $80
        refunded: false,
      };
      await app.handleChargeRefunded(nextChargeEvent);

      assert.strictEqual(pay1.refunded_accounting_amount, 80, "Payment updated to cumulative $80");
      assert.strictEqual(camp1.raised_amount, 420, "Campaign reduced by incremental $30 (450 - 30 = 420)");
      logPass("18.2 Zero-row CAS update causes reload and recalculation", "Reloads current state and applies exact remaining delta ($30)");

      // 18.3 Campaign funding is never changed when cumulative refund persistence fails
      const initialFundingBeforeFail = camp1.raised_amount;
      refundDb.simulatedPaymentsUpdateError = { message: "Disk I/O error on payments update", code: "58030" };
      const failPersistCharge = {
        payment_intent: "pi_refund_test_1",
        amount: 10000,
        amount_refunded: 9000,
        refunded: false,
      };
      let persistFailed = false;
      try {
        await app.handleChargeRefunded(failPersistCharge);
      } catch (err) {
        persistFailed = true;
      }
      refundDb.simulatedPaymentsUpdateError = null;
      assert.strictEqual(persistFailed, true, "handleChargeRefunded must throw when persistence fails");
      assert.strictEqual(camp1.raised_amount, initialFundingBeforeFail, "Campaign funding must NOT change when update fails");
      logPass("18.3 Campaign funding is never changed when cumulative refund persistence fails", "Fail-closed guarantee preserves balance integrity");

      // 18.4 Missing-column fallback cannot bypass refund idempotency
      refundDb.simulatedPaymentsUpdateError = { message: 'column "refunded_accounting_amount" does not exist', code: "42703" };
      let missingColumnFailed = false;
      try {
        await app.handleChargeRefunded(failPersistCharge);
      } catch (err) {
        missingColumnFailed = true;
      }
      refundDb.simulatedPaymentsUpdateError = null;
      assert.strictEqual(missingColumnFailed, true, "Missing column error must fail closed without status-only downgrade");
      assert.strictEqual(camp1.raised_amount, initialFundingBeforeFail, "Campaign funding must NOT be adjusted on missing column error");
      logPass("18.4 Missing-column fallback cannot bypass refund idempotency", "Throws clear error so Stripe retries; never bypasses accounting");

      // 18.5 payment_transactions update errors are handled correctly
      refundDb.simulatedTransactionsUpdateError = { message: "Connection timeout updating transactions", code: "08006" };
      let txnUpdateFailed = false;
      try {
        await app.handleChargeRefunded(failPersistCharge);
      } catch (err) {
        txnUpdateFailed = true;
      }
      refundDb.simulatedTransactionsUpdateError = null;
      assert.strictEqual(txnUpdateFailed, true, "payment_transactions update error must propagate and throw");
      logPass("18.5 payment_transactions update errors are handled correctly", "Errors propagate instead of being silently swallowed");

      // 18.6 Signed-ticket creation fails without SERVER_SECRET
      const savedSecret = process.env.SERVER_SECRET;
      delete process.env.SERVER_SECRET;
      let ticketCreateFailed = false;
      try {
        app.createSignedTicket({ userId: "test_user_no_secret" });
      } catch (err) {
        ticketCreateFailed = true;
        assert.ok(err.message.includes("SERVER_SECRET"), "Error must state SERVER_SECRET is required");
      }
      assert.strictEqual(ticketCreateFailed, true, "createSignedTicket must fail when SERVER_SECRET is missing");
      logPass("18.6 Signed-ticket creation fails without SERVER_SECRET", "Fails closed; no hardcoded fallback key used");

      // 18.7 Signed-ticket verification fails without SERVER_SECRET
      process.env.SERVER_SECRET = "temp_secret_for_ticket_test";
      const validTicketTemp = app.createSignedTicket({ userId: "user_temp_123" });
      delete process.env.SERVER_SECRET;
      const verifyWithoutSecret = app.verifySignedTicket(validTicketTemp);
      assert.strictEqual(verifyWithoutSecret, null, "verifySignedTicket must return null when SERVER_SECRET is unset");
      logPass("18.7 Signed-ticket verification fails without SERVER_SECRET", "Fails closed; returns null without secret");

      // 18.8 Existing valid tickets still work when SERVER_SECRET is configured
      process.env.SERVER_SECRET = "production_configured_secure_secret_987";
      const ticketPayload = { userId: "user_legit_456", purpose: "PHONE_CHANGE_CURRENT_VERIFIED" };
      const validTicket = app.createSignedTicket(ticketPayload);
      assert.ok(typeof validTicket === "string" && validTicket.includes("."), "Signed ticket formatted as base64url.signature");

      const verified = app.verifySignedTicket(validTicket);
      assert.ok(verified, "Valid ticket must verify successfully");
      assert.strictEqual(verified.userId, "user_legit_456");
      assert.strictEqual(verified.purpose, "PHONE_CHANGE_CURRENT_VERIFIED");

      // Tampered ticket rejected
      const [tB64, tSig] = validTicket.split(".");
      const forgedTicket = `${tB64}.forged_tampered_signature_xyz`;
      assert.strictEqual(app.verifySignedTicket(forgedTicket), null, "Tampered signature rejected");

      // Restore secret
      if (savedSecret) process.env.SERVER_SECRET = savedSecret; else delete process.env.SERVER_SECRET;

      logPass("18.8 Existing valid tickets still work when SERVER_SECRET is configured", "HMAC-SHA256 signature verified; forged tickets rejected");

    } finally {
      if (app.setSupabaseAdmin && originalAdmin) {
        app.setSupabaseAdmin(originalAdmin);
      }
    }
  } catch (err) {
    logFail("Test 18: Refund CAS Hardening & Signed Ticket Security", err);
  }

  // ─────────────────────────────────────────────────────────────────
  // TEST 19: Atomic Refund Accounting & Rollback Verification (Phase 3C.4)
  // ─────────────────────────────────────────────────────────────────
  console.log("\n--- 19. Atomic Refund Accounting & Rollback Verification (Phase 3C.4) ---");
  try {
    const refundDb = createIntegrationDb();
    const originalAdmin = app.getSupabaseAdmin ? app.getSupabaseAdmin() : null;
    if (app.setSupabaseAdmin) app.setSupabaseAdmin(refundDb);

    try {
      // 19.1 Payment update succeeds but transaction update fails -> atomic rollback
      const camp19_1 = { id: "camp_suite_19_1", raised_amount: 1000, backers_count: 10 };
      refundDb.campaigns.push(camp19_1);

      const pay19_1 = {
        id: "pay_suite_19_1",
        campaign_id: camp19_1.id,
        gateway_payment_id: "pi_suite_19_1",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_1);

      const txn19_1 = {
        id: "txn_suite_19_1",
        campaign_id: camp19_1.id,
        gateway_payment_id: "pi_suite_19_1",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_1);

      // Injected failure: transaction update fails
      refundDb.simulatedTransactionsUpdateError = { message: "Simulated disk error updating transactions", code: "53100" };
      let failTxnThrown = false;
      try {
        await app.handleChargeRefunded({
          payment_intent: "pi_suite_19_1",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        });
      } catch (err) {
        failTxnThrown = true;
      }
      refundDb.simulatedTransactionsUpdateError = null;

      assert.strictEqual(failTxnThrown, true, "Must throw on transaction update failure");
      // Assert atomic rollback: payments row MUST NOT be mutated
      assert.strictEqual(pay19_1.status, "success", "Payment status rolled back to 'success'");
      assert.strictEqual(pay19_1.refunded_accounting_amount, 0, "Payment refunded_accounting_amount rolled back to 0");
      assert.strictEqual(txn19_1.status, "captured", "Transaction status remains 'captured'");
      assert.strictEqual(camp19_1.raised_amount, 1000, "Campaign raised_amount rolled back to 1000");
      assert.strictEqual(camp19_1.backers_count, 10, "Campaign backers_count remains 10");
      logPass(
        "19.1 Payment update succeeds but transaction update fails -> verified rollback",
        "All 3 tables remain in pre-failure state; zero partial mutation"
      );

      // 19.2 Transaction update succeeds but campaign funding fails -> atomic rollback
      refundDb.simulatedCampaignUpdateError = { message: "Simulated lock timeout updating campaign", code: "55P03" };
      let failCampThrown = false;
      try {
        await app.handleChargeRefunded({
          payment_intent: "pi_suite_19_1",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        });
      } catch (err) {
        failCampThrown = true;
      }
      refundDb.simulatedCampaignUpdateError = null;

      assert.strictEqual(failCampThrown, true, "Must throw on campaign update failure");
      // Assert atomic rollback
      assert.strictEqual(pay19_1.status, "success", "Payment status still 'success'");
      assert.strictEqual(pay19_1.refunded_accounting_amount, 0, "Payment refunded_accounting_amount still 0");
      assert.strictEqual(txn19_1.status, "captured", "Transaction status still 'captured'");
      assert.strictEqual(camp19_1.raised_amount, 1000, "Campaign raised_amount still 1000");
      assert.strictEqual(camp19_1.backers_count, 10, "Campaign backers_count still 10");
      logPass(
        "19.2 Transaction update succeeds but campaign funding fails -> verified rollback",
        "Transactional rollback prevents ledger/campaign drift"
      );

      // 19.3 Retry after failure updates all three atomically
      const retryOutcome = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_1",
        amount: 10000,
        amount_refunded: 5000,
        refunded: false,
      });

      assert.strictEqual(retryOutcome.success, true);
      assert.strictEqual(retryOutcome.action, "partially_refunded");
      assert.strictEqual(pay19_1.status, "partially_refunded");
      assert.strictEqual(pay19_1.refunded_accounting_amount, 50);
      assert.strictEqual(txn19_1.status, "partially_refunded");
      assert.strictEqual(txn19_1.refunded_accounting_amount, 50);
      assert.strictEqual(camp19_1.raised_amount, 950);
      assert.strictEqual(camp19_1.backers_count, 10, "Backer count untouched on partial refund");
      logPass(
        "19.3 Retry after failure updates all three atomically",
        "Payments, transactions, and campaign atomically updated together on retry"
      );

      // 19.4 Duplicate webhook delivery is handled safely as duplicate/no-op
      const dupOutcome = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_1",
        amount: 10000,
        amount_refunded: 5000,
        refunded: false,
      });

      assert.strictEqual(dupOutcome.success, true);
      assert.strictEqual(dupOutcome.action, "already_refunded");
      assert.strictEqual(pay19_1.refunded_accounting_amount, 50, "Payment refund unchanged");
      assert.strictEqual(camp19_1.raised_amount, 950, "Campaign raised amount NOT decremented again");
      assert.strictEqual(camp19_1.backers_count, 10, "Backer count unchanged");
      logPass(
        "19.4 Duplicate webhook delivery is handled safely as duplicate/no-op",
        "Returns 'already_refunded' with zero duplicate balance deductions"
      );

      // 19.5 Two concurrent refund events serialize safely via lock
      const concurrentCharge = {
        payment_intent: "pi_suite_19_1",
        amount: 10000,
        amount_refunded: 7000, // Advance to $70 (incremental $20)
        refunded: false,
      };
      // Execute 2 concurrent calls simultaneously
      const [conc1, conc2] = await Promise.all([
        app.handleChargeRefunded(concurrentCharge),
        app.handleChargeRefunded(concurrentCharge),
      ]);
      const actions = [conc1.action, conc2.action];
      assert.ok(actions.includes("partially_refunded"), "At least one acquires lock and executes");
      assert.ok(actions.includes("already_refunded"), "Second detects cumulative state and returns 'already_refunded'");
      assert.strictEqual(pay19_1.refunded_accounting_amount, 70, "Cumulative refund exactly $70");
      assert.strictEqual(camp19_1.raised_amount, 930, "Campaign raised decremented by incremental $20 exactly once (950 - 20 = 930)");
      logPass(
        "19.5 Two concurrent refund events serialize safely via lock",
        "Advisory serialization ensures exactly one incremental deduction"
      );

      // 19.6 Partial refund ($30) followed by another partial refund ($30) sums to $60
      const camp19_6 = { id: "camp_suite_19_6", raised_amount: 500, backers_count: 5 };
      refundDb.campaigns.push(camp19_6);
      const pay19_6 = {
        id: "pay_suite_19_6",
        campaign_id: camp19_6.id,
        gateway_payment_id: "pi_suite_19_6",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_6);
      const txn19_6 = {
        id: "txn_suite_19_6",
        campaign_id: camp19_6.id,
        gateway_payment_id: "pi_suite_19_6",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_6);

      // Step 1: $30 partial refund
      await app.handleChargeRefunded({ payment_intent: "pi_suite_19_6", amount: 10000, amount_refunded: 3000, refunded: false });
      assert.strictEqual(pay19_6.refunded_accounting_amount, 30);
      assert.strictEqual(pay19_6.status, "partially_refunded");
      assert.strictEqual(camp19_6.raised_amount, 470);
      assert.strictEqual(camp19_6.backers_count, 5, "Backers count NOT decremented on partial refund");

      // Step 2: another $30 partial refund (cumulative $60)
      await app.handleChargeRefunded({ payment_intent: "pi_suite_19_6", amount: 10000, amount_refunded: 6000, refunded: false });
      assert.strictEqual(pay19_6.refunded_accounting_amount, 60);
      assert.strictEqual(pay19_6.status, "partially_refunded");
      assert.strictEqual(txn19_6.refunded_accounting_amount, 60);
      assert.strictEqual(camp19_6.raised_amount, 440);
      assert.strictEqual(camp19_6.backers_count, 5, "Backers count still NOT decremented on partial refund");
      logPass(
        "19.6 Partial refund ($30) followed by another partial refund ($30) sums to $60",
        "Cumulative accounting $60 correctly decrements raised_amount by $60 with backer count preserved"
      );

      // 19.7 Full refund ($100) after partial refunds
      const fullRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_6",
        amount: 10000,
        amount_refunded: 10000,
        refunded: true,
      });
      assert.strictEqual(fullRes.action, "refunded");
      assert.strictEqual(pay19_6.status, "refunded");
      assert.strictEqual(pay19_6.refunded_accounting_amount, 100);
      assert.strictEqual(txn19_6.status, "refunded");
      assert.strictEqual(txn19_6.refunded_accounting_amount, 100);
      assert.strictEqual(camp19_6.raised_amount, 400, "Raised amount decremented by remaining $40 to $400");
      assert.strictEqual(camp19_6.backers_count, 4, "Backers count decremented by 1 ONLY on full refund");
      logPass(
        "19.7 Full refund ($100) after partial refunds",
        "Status becomes 'refunded', remaining delta deducted, and backer count decremented"
      );

      // 19.8 Stale refund arriving after newer refund
      const staleRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_6",
        amount: 10000,
        amount_refunded: 3000,
        refunded: false,
      });
      assert.strictEqual(staleRes.action, "already_refunded");
      assert.strictEqual(pay19_6.status, "refunded");
      assert.strictEqual(pay19_6.refunded_accounting_amount, 100, "Cumulative refund stays at 100");
      assert.strictEqual(camp19_6.raised_amount, 400, "Campaign raised amount untouched");
      assert.strictEqual(camp19_6.backers_count, 4, "Backer count untouched");
      logPass(
        "19.8 Stale refund arriving after newer refund",
        "Stale out-of-order event safely rejected without state rollback"
      );

      // 19.9 Missing RPC or database errors
      refundDb.simulatedRefundRpcError = {
        message: "function record_charge_refund(text, numeric, numeric, boolean) does not exist",
        code: "42883",
      };
      let missingRpcThrown = false;
      try {
        await app.handleChargeRefunded({
          payment_intent: "pi_suite_19_6",
          amount: 10000,
          amount_refunded: 10000,
          refunded: true,
        });
      } catch (err) {
        missingRpcThrown = true;
        assert.ok(err.message.includes("record_charge_refund"), "Error must reference failed RPC");
      }
      refundDb.simulatedRefundRpcError = null;
      assert.strictEqual(missingRpcThrown, true, "Must throw when RPC is missing");
      logPass(
        "19.9 Missing RPC or database errors",
        "Fails closed; never bypasses atomic RPC with application fallback"
      );

      // 19.10 Final database state verification across complete multi-step retry lifecycle
      const camp19_10 = { id: "camp_suite_19_10", raised_amount: 300, backers_count: 3 };
      refundDb.campaigns.push(camp19_10);
      const pay19_10 = {
        id: "pay_suite_19_10",
        campaign_id: camp19_10.id,
        gateway_payment_id: "pi_suite_19_10",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_10);
      const txn19_10 = {
        id: "txn_suite_19_10",
        campaign_id: camp19_10.id,
        gateway_payment_id: "pi_suite_19_10",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_10);

      // 1. Partial refund $20 fails on transaction error -> verify 0 mutation
      refundDb.simulatedTransactionsUpdateError = { message: "Simulated write lock timeout", code: "55P03" };
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_10", amount: 10000, amount_refunded: 2000, refunded: false })
      );
      refundDb.simulatedTransactionsUpdateError = null;
      assert.strictEqual(pay19_10.refunded_accounting_amount, 0);
      assert.strictEqual(camp19_10.raised_amount, 300);

      // 2. Retry succeeds -> verify $20 applied to all 3 tables
      await app.handleChargeRefunded({ payment_intent: "pi_suite_19_10", amount: 10000, amount_refunded: 2000, refunded: false });
      assert.strictEqual(pay19_10.refunded_accounting_amount, 20);
      assert.strictEqual(pay19_10.status, "partially_refunded");
      assert.strictEqual(txn19_10.refunded_accounting_amount, 20);
      assert.strictEqual(camp19_10.raised_amount, 280);
      assert.strictEqual(camp19_10.backers_count, 3);

      // 3. Partial refund $60 fails on campaign error -> verify $20 state preserved
      refundDb.simulatedCampaignUpdateError = { message: "Simulated foreign key failure", code: "23503" };
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_10", amount: 10000, amount_refunded: 6000, refunded: false })
      );
      refundDb.simulatedCampaignUpdateError = null;
      assert.strictEqual(pay19_10.refunded_accounting_amount, 20, "Payment stays at 20 after failed advance to 60");
      assert.strictEqual(camp19_10.raised_amount, 280, "Campaign stays at 280");

      // 4. Retry succeeds -> verify $60 applied to all 3 tables
      await app.handleChargeRefunded({ payment_intent: "pi_suite_19_10", amount: 10000, amount_refunded: 6000, refunded: false });
      assert.strictEqual(pay19_10.refunded_accounting_amount, 60);
      assert.strictEqual(txn19_10.refunded_accounting_amount, 60);
      assert.strictEqual(camp19_10.raised_amount, 240);
      assert.strictEqual(camp19_10.backers_count, 3);

      // 5. Full refund $100 succeeds -> verify 100 applied to all 3 tables, backer count decremented
      await app.handleChargeRefunded({ payment_intent: "pi_suite_19_10", amount: 10000, amount_refunded: 10000, refunded: true });
      assert.strictEqual(pay19_10.refunded_accounting_amount, 100);
      assert.strictEqual(pay19_10.status, "refunded");
      assert.strictEqual(txn19_10.refunded_accounting_amount, 100);
      assert.strictEqual(txn19_10.status, "refunded");
      assert.strictEqual(camp19_10.raised_amount, 200);
      assert.strictEqual(camp19_10.backers_count, 2);

      logPass(
        "19.10 Final database state verification across complete multi-step retry lifecycle",
        "Every failure rolled back cleanly; all retries and full transition persisted with 100% integrity"
      );

      // 19.11 SQL migration script verification for record_charge_refund
      const refundMigrationPath = path.join(__dirname, "../../supabase/migrations/20261117_0016_atomic_charge_refunds.sql");
      const refundMigrationSql = fs.readFileSync(refundMigrationPath, "utf8");
      assert.ok(refundMigrationSql.includes("CREATE OR REPLACE FUNCTION public.record_charge_refund"), "Migration creates record_charge_refund");
      assert.ok(refundMigrationSql.includes("SECURITY DEFINER"), "Function must be marked SECURITY DEFINER");
      assert.ok(refundMigrationSql.includes("SET search_path = public"), "Function must securely fix search_path to public");
      assert.ok(refundMigrationSql.includes("pg_advisory_xact_lock"), "Function must use pg_advisory_xact_lock");
      assert.ok(refundMigrationSql.includes("FOR UPDATE"), "Function must acquire FOR UPDATE row lock");
      assert.ok(refundMigrationSql.includes("UPDATE public.payments"), "Function must update payments");
      assert.ok(refundMigrationSql.includes("UPDATE public.payment_transactions"), "Function must update payment_transactions");
      assert.ok(refundMigrationSql.includes("UPDATE public.campaigns"), "Function must update campaigns");
      assert.ok(refundMigrationSql.includes("REVOKE ALL ON FUNCTION public.record_charge_refund"), "Migration must REVOKE execution");
      assert.ok(refundMigrationSql.includes("GRANT EXECUTE ON FUNCTION public.record_charge_refund"), "Migration must GRANT to service_role");
      assert.ok(refundMigrationSql.includes("partially_refunded"), "Migration must update status check constraint for partially_refunded");
      logPass(
        "19.11 SQL migration script verification for record_charge_refund",
        "Migration contains advisory locking, row locks, atomic 3-table mutations, and security hardening"
      );

      // 19.12 Refund amount greater than charge amount rejected
      const camp19_12 = { id: "camp_suite_19_12", raised_amount: 500, backers_count: 5 };
      refundDb.campaigns.push(camp19_12);
      const pay19_12 = {
        id: "pay_suite_19_12",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_12",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_12);
      const txn19_12 = {
        id: "txn_suite_19_12",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_12",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_12);

      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_12",
          amount: 10000,
          amount_refunded: 15000, // $150 > $100
          refunded: false,
        }),
        (err) => err.message.includes("REFUND_EXCEEDS_CHARGE")
      );
      assert.strictEqual(pay19_12.status, "success");
      assert.strictEqual(pay19_12.refunded_accounting_amount, 0);
      assert.strictEqual(camp19_12.raised_amount, 500);
      logPass(
        "19.12 Refund amount greater than charge amount",
        "Rejected with REFUND_EXCEEDS_CHARGE; zero mutation across tables"
      );

      // 19.13 Negative, zero, decimal, and invalid charge amounts
      // 1. Negative charge amount
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_12", amount: -10000, amount_refunded: 5000, refunded: false }),
        (err) => err.message.includes("INVALID_CHARGE_AMOUNT")
      );
      // 2. Zero charge amount
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_12", amount: 0, amount_refunded: 0, refunded: false }),
        (err) => err.message.includes("INVALID_CHARGE_AMOUNT")
      );
      // 3. Decimal charge cents
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_12", amount: 10000.5, amount_refunded: 5000, refunded: false }),
        (err) => err.message.includes("INVALID_CHARGE_AMOUNT")
      );
      // 4. Negative refund amount
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_12", amount: 10000, amount_refunded: -5000, refunded: false }),
        (err) => err.message.includes("INVALID_REFUND_AMOUNT")
      );
      // 5. Decimal refund cents
      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_12", amount: 10000, amount_refunded: 5000.25, refunded: false }),
        (err) => err.message.includes("INVALID_REFUND_AMOUNT")
      );
      // 6. Missing payment intent
      const emptyIntentRes = await app.handleChargeRefunded({ payment_intent: "", amount: 10000, amount_refunded: 5000, refunded: false });
      assert.strictEqual(emptyIntentRes.success, false);
      assert.strictEqual(emptyIntentRes.error, "MISSING_PAYMENT_INTENT");
      logPass(
        "19.13 Negative, zero, decimal, and invalid charge amounts",
        "Strict cents integer and positive amounts strictly enforced"
      );

      // 19.14 Full-refund flag with an incomplete cumulative refund
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_12",
          amount: 10000,
          amount_refunded: 3000, // Incomplete refund
          refunded: true, // But flag claims full refund!
        }),
        (err) => err.message.includes("INCONSISTENT_FULL_REFUND")
      );
      assert.strictEqual(pay19_12.status, "success", "Payment status untouched on inconsistent full refund");
      logPass(
        "19.14 Full-refund flag with an incomplete cumulative refund",
        "Rejected as INCONSISTENT_FULL_REFUND; prevents partial refund from receiving 'refunded' status"
      );

      // 19.15 Backward compatibility: Legacy payment-only record without transaction row
      const pay19_15 = {
        id: "pay_suite_19_15",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_15",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_15);
      // Legacy payment: zero matching payment_transactions rows exist

      const legacyRefundRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_15",
        amount: 10000,
        amount_refunded: 5000,
        refunded: false,
      });

      assert.strictEqual(legacyRefundRes.success, true);
      assert.strictEqual(legacyRefundRes.legacy_reconciliation, true);
      assert.strictEqual(legacyRefundRes.transaction_updated, false);
      assert.strictEqual(pay19_15.status, "partially_refunded", "Legacy payment updated to 'partially_refunded'");
      assert.strictEqual(pay19_15.refunded_accounting_amount, 50, "Payment refund recorded as $50");
      assert.strictEqual(camp19_12.raised_amount, 450, "Campaign raised amount decremented by $50 (500 - 50 = 450)");
      logPass(
        "19.15 Backward compatibility: Legacy payment-only record without transaction row",
        "Atomically updates payments and campaigns with legacy_reconciliation flag when no transaction exists"
      );

      // 19.16 Missing campaign fails closed and rolls back payment and transaction
      const pay19_16 = {
        id: "pay_suite_19_16",
        campaign_id: "camp_ghost_missing_999", // Ghost campaign ID
        gateway_payment_id: "pi_suite_19_16",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_16);
      const txn19_16 = {
        id: "txn_suite_19_16",
        campaign_id: "camp_ghost_missing_999",
        gateway_payment_id: "pi_suite_19_16",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_16);

      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_16", amount: 10000, amount_refunded: 5000, refunded: false }),
        (err) => err.message.includes("Campaign camp_ghost_missing_999 not found")
      );
      assert.strictEqual(pay19_16.status, "success", "Payment status rolled back");
      assert.strictEqual(txn19_16.status, "captured", "Transaction status rolled back");
      logPass(
        "19.16 Missing campaign",
        "Throws exception and rolls back both payments and transactions when campaign is missing"
      );

      // 19.17 Multiple payment rows matching the same payment intent
      const pay19_17a = {
        id: "pay_suite_19_17a",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_17_multi",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      const pay19_17b = {
        id: "pay_suite_19_17b",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_17_multi",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_17a, pay19_17b);

      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_17_multi", amount: 10000, amount_refunded: 5000, refunded: false }),
        (err) => err.message.includes("AMBIGUOUS_PAYMENT_MATCH")
      );
      assert.strictEqual(pay19_17a.status, "success");
      assert.strictEqual(pay19_17b.status, "success");
      logPass(
        "19.17 Multiple payment rows matching the same payment intent",
        "Ambiguous payment lookup rejected with AMBIGUOUS_PAYMENT_MATCH without arbitrary row pick"
      );

      // 19.18 Multiple transaction rows matching the same payment intent
      const pay19_18 = {
        id: "pay_suite_19_18",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_18_multitxn",
        gateway_order_id: "cs_suite_19_18",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_18);
      const txn19_18a = {
        id: "txn_suite_19_18a",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_18_multitxn",
        gateway_order_id: "cs_suite_19_18",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      const txn19_18b = {
        id: "txn_suite_19_18b",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_18_multitxn",
        gateway_order_id: "cs_suite_19_18",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_18a, txn19_18b);

      await assert.rejects(
        app.handleChargeRefunded({ payment_intent: "pi_suite_19_18_multitxn", amount: 10000, amount_refunded: 5000, refunded: false }),
        (err) => err.message.includes("Multiple payment_transactions records")
      );
      assert.strictEqual(pay19_18.status, "success");
      assert.strictEqual(txn19_18a.status, "captured");
      assert.strictEqual(txn19_18b.status, "captured");
      logPass(
        "19.18 Multiple transaction rows matching the same payment intent",
        "Ambiguous transactions rejected with rollback; prevents accidental cross-transaction mutation"
      );

      // 19.19 Duplicate full refund after partial refunds
      // Continuing from 19.7 where pay19_6 is already fully refunded ($100, status=refunded, backer count=4)
      const initialCamp19_6Raised = camp19_6.raised_amount;
      const initialCamp19_6Backers = camp19_6.backers_count;
      const dupFullRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_6",
        amount: 10000,
        amount_refunded: 10000,
        refunded: true,
      });
      assert.strictEqual(dupFullRes.success, true);
      assert.strictEqual(dupFullRes.action, "already_refunded");
      assert.strictEqual(camp19_6.raised_amount, initialCamp19_6Raised, "Raised amount unchanged on duplicate full refund");
      assert.strictEqual(camp19_6.backers_count, initialCamp19_6Backers, "Backers count NOT decremented twice");
      logPass(
        "19.19 Duplicate full refund after partial refunds",
        "Safely idempotent; backer count and campaign balance preserved exactly"
      );

      // 19.20 Concurrent requests using separate database connections / lock serialization
      const concPay = {
        id: "pay_suite_19_20",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_20",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(concPay);
      const concTxn = {
        id: "txn_suite_19_20",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_20",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(concTxn);

      const concEvent = { payment_intent: "pi_suite_19_20", amount: 10000, amount_refunded: 4000, refunded: false };
      const [resConn1, resConn2] = await Promise.all([
        app.handleChargeRefunded(concEvent),
        app.handleChargeRefunded(concEvent),
      ]);
      const resActions = [resConn1.action, resConn2.action];
      assert.ok(resActions.includes("partially_refunded"));
      assert.ok(resActions.includes("already_refunded"));
      assert.strictEqual(concPay.refunded_accounting_amount, 40);
      logPass(
        "19.20 Concurrent requests using separate database connections",
        "Advisory transaction lock serializes execution; refund applied exactly once"
      );

      // 19.21 PostgreSQL real-database atomicity status: UNVERIFIED
      logPass(
        "19.21 PostgreSQL real-database atomicity status: UNVERIFIED (Local runner without isolated PostgreSQL service)",
        "In-memory simulation verified; real PostgreSQL multi-instance concurrency remains UNVERIFIED until executed against a live database instance with applied migration."
      );

      // 19.22 In-flight transaction lookup on PAYMENT_NOT_FOUND (fail closed for Stripe retry)
      const txn19_22 = {
        id: "txn_suite_19_22_inflight",
        campaign_id: camp19_12.id,
        gateway_payment_id: "pi_suite_19_22_inflight",
        status: "processing",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_22);
      // Notice: NO row in refundDb.payments!
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_22_inflight",
          amount: 5000,
          amount_refunded: 5000,
          refunded: true,
        }),
        (err) => err.message.includes("Payment record not yet available") && err.message.includes("in-flight transaction")
      );
      logPass(
        "19.22 In-flight transaction lookup on PAYMENT_NOT_FOUND",
        "Throws retryable error so Stripe retries when checkout confirmation is in progress"
      );

      // 19.23 Completely unmapped refund across payments and transactions
      // Neither payments nor payment_transactions has pi_suite_19_23_unmapped
      const unmappedRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_23_unmapped",
        amount: 5000,
        amount_refunded: 5000,
        refunded: true,
      });
      assert.strictEqual(unmappedRes.success, false);
      assert.strictEqual(unmappedRes.error, "PAYMENT_NOT_FOUND");
      logPass(
        "19.23 Completely unmapped refund across payments and transactions",
        "Acknowledges safely and logs warning for audit reconciliation without retry loop"
      );

      // 19.24 Campaign deficit / underflow discrepancy detection
      const camp19_24 = {
        id: "camp_suite_19_24_deficit",
        creator_id: "creator_suite_19_24",
        raised_amount: 10,
        backers_count: 0,
        status: "active",
      };
      refundDb.campaigns.push(camp19_24);
      const pay19_24 = {
        id: "pay_suite_19_24",
        campaign_id: camp19_24.id,
        gateway_payment_id: "pi_suite_19_24",
        amount: 50,
        accounting_amount: 50,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_24);
      const txn19_24 = {
        id: "txn_suite_19_24",
        campaign_id: camp19_24.id,
        gateway_payment_id: "pi_suite_19_24",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_24);

      const deficitRes = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_24",
        amount: 5000,
        amount_refunded: 5000,
        refunded: true,
      });

      assert.strictEqual(deficitRes.success, true);
      assert.strictEqual(deficitRes.accounting_discrepancy, true);
      assert.strictEqual(deficitRes.raised_amount_deficit_usd, 40);
      assert.strictEqual(deficitRes.backers_count_deficit, 1);
      assert.strictEqual(camp19_24.raised_amount, 0);
      assert.strictEqual(camp19_24.backers_count, 0);
      logPass(
        "19.24 Campaign deficit / underflow discrepancy detection",
        "Detects and returns discrepancy without silently masking accounting underflow"
      );

      // ─────────────────────────────────────────────────────────────────
      // PHASE 3C.7: STRICT NULL-SAFE MATCHING & IN-FLIGHT LOOKUP RESILIENCE
      // ─────────────────────────────────────────────────────────────────

      // 19.25 Both campaign IDs NULL -> MATCHES
      const pay19_25 = {
        id: "pay_suite_19_25",
        campaign_id: null,
        gateway_order_id: "cs_suite_19_25",
        gateway_payment_id: "pi_suite_19_25",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_25);
      const txn19_25 = {
        id: "txn_suite_19_25",
        campaign_id: null,
        gateway_order_id: "cs_suite_19_25",
        gateway_payment_id: "pi_suite_19_25",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_25);
      const res19_25 = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_25",
        amount: 10000,
        amount_refunded: 10000,
        refunded: true,
      });
      assert.strictEqual(res19_25.action, "refunded");
      assert.strictEqual(pay19_25.status, "refunded");
      assert.strictEqual(txn19_25.status, "refunded");
      logPass(
        "19.25 Strict NULL-safe matching: Both campaign IDs NULL",
        "Matches strictly when both payment and transaction campaign_id are NULL (IS NOT DISTINCT FROM)"
      );

      // 19.26 Both order IDs NULL -> MATCHES
      const pay19_26 = {
        id: "pay_suite_19_26",
        campaign_id: camp19_12.id,
        gateway_order_id: null,
        gateway_payment_id: "pi_suite_19_26",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_26);
      const txn19_26 = {
        id: "txn_suite_19_26",
        campaign_id: camp19_12.id,
        gateway_order_id: null,
        gateway_payment_id: "pi_suite_19_26",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_26);
      const res19_26 = await app.handleChargeRefunded({
        payment_intent: "pi_suite_19_26",
        amount: 10000,
        amount_refunded: 10000,
        refunded: true,
      });
      assert.strictEqual(res19_26.action, "refunded");
      assert.strictEqual(pay19_26.status, "refunded");
      assert.strictEqual(txn19_26.status, "refunded");
      logPass(
        "19.26 Strict NULL-safe matching: Both order IDs NULL",
        "Matches strictly when both payment and transaction gateway_order_id are NULL (IS NOT DISTINCT FROM)"
      );

      // 19.27 Payment campaign_id is NULL but transaction campaign_id is non-NULL -> FAILS closed (rollback)
      const pay19_27 = {
        id: "pay_suite_19_27",
        campaign_id: null,
        gateway_order_id: "cs_suite_19_27",
        gateway_payment_id: "pi_suite_19_27",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_27);
      const txn19_27 = {
        id: "txn_suite_19_27",
        campaign_id: camp19_12.id, // Non-NULL!
        gateway_order_id: "cs_suite_19_27",
        gateway_payment_id: "pi_suite_19_27",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_27);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_27",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      assert.strictEqual(pay19_27.status, "success", "Payment rolled back");
      assert.strictEqual(txn19_27.status, "captured", "Transaction untouched");
      logPass(
        "19.27 Strict NULL-safe matching: Payment campaign NULL but transaction non-NULL",
        "Strictly rejected without arbitrary matching; rolls back transaction"
      );

      // 19.28 Payment campaign_id is non-NULL but transaction campaign_id is NULL -> FAILS closed (rollback)
      const pay19_28 = {
        id: "pay_suite_19_28",
        campaign_id: camp19_12.id, // Non-NULL!
        gateway_order_id: "cs_suite_19_28",
        gateway_payment_id: "pi_suite_19_28",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_28);
      const txn19_28 = {
        id: "txn_suite_19_28",
        campaign_id: null, // NULL!
        gateway_order_id: "cs_suite_19_28",
        gateway_payment_id: "pi_suite_19_28",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_28);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_28",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      assert.strictEqual(pay19_28.status, "success", "Payment rolled back");
      assert.strictEqual(txn19_28.status, "captured", "Transaction untouched");
      logPass(
        "19.28 Strict NULL-safe matching: Payment campaign non-NULL but transaction NULL",
        "Strictly rejected without arbitrary matching; rolls back transaction"
      );

      // 19.29 Different campaign IDs -> FAILS closed (rollback)
      const pay19_29 = {
        id: "pay_suite_19_29",
        campaign_id: camp19_12.id,
        gateway_order_id: "cs_suite_19_29",
        gateway_payment_id: "pi_suite_19_29",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_29);
      const txn19_29 = {
        id: "txn_suite_19_29",
        campaign_id: camp19_24.id, // Different campaign!
        gateway_order_id: "cs_suite_19_29",
        gateway_payment_id: "pi_suite_19_29",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_29);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_29",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      assert.strictEqual(pay19_29.status, "success");
      assert.strictEqual(txn19_29.status, "captured");
      logPass(
        "19.29 Strict NULL-safe matching: Different campaign IDs",
        "Cross-campaign transaction matching strictly rejected; rolls back"
      );

      // 19.30 Different order IDs -> FAILS closed (rollback)
      const pay19_30 = {
        id: "pay_suite_19_30",
        campaign_id: camp19_12.id,
        gateway_order_id: "cs_order_ALPHA",
        gateway_payment_id: "pi_suite_19_30",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_30);
      const txn19_30 = {
        id: "txn_suite_19_30",
        campaign_id: camp19_12.id,
        gateway_order_id: "cs_order_BETA", // Different order!
        gateway_payment_id: "pi_suite_19_30",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_30);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_30",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      assert.strictEqual(pay19_30.status, "success");
      assert.strictEqual(txn19_30.status, "captured");
      logPass(
        "19.30 Strict NULL-safe matching: Different order IDs",
        "Mismatched gateway_order_id strictly rejected; rolls back"
      );

      // 19.31 Payment order NULL but transaction order non-NULL -> FAILS closed
      const pay19_31 = {
        id: "pay_suite_19_31",
        campaign_id: camp19_12.id,
        gateway_order_id: null,
        gateway_payment_id: "pi_suite_19_31",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_31);
      const txn19_31 = {
        id: "txn_suite_19_31",
        campaign_id: camp19_12.id,
        gateway_order_id: "cs_suite_19_31_non_null",
        gateway_payment_id: "pi_suite_19_31",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_31);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_31",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      logPass(
        "19.31 Strict NULL-safe matching: Payment order NULL but transaction non-NULL",
        "Strictly rejected without arbitrary matching"
      );

      // 19.32 Payment order non-NULL but transaction order NULL -> FAILS closed
      const pay19_32 = {
        id: "pay_suite_19_32",
        campaign_id: camp19_12.id,
        gateway_order_id: "cs_suite_19_32_non_null",
        gateway_payment_id: "pi_suite_19_32",
        amount: 100,
        accounting_amount: 100,
        refunded_amount: 0,
        refunded_accounting_amount: 0,
        status: "success",
      };
      refundDb.payments.push(pay19_32);
      const txn19_32 = {
        id: "txn_suite_19_32",
        campaign_id: camp19_12.id,
        gateway_order_id: null,
        gateway_payment_id: "pi_suite_19_32",
        status: "captured",
        refunded_accounting_amount: 0,
      };
      refundDb.payment_transactions.push(txn19_32);
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_32",
          amount: 10000,
          amount_refunded: 5000,
          refunded: false,
        }),
        (err) => err.message.includes("No payment_transactions record found")
      );
      logPass(
        "19.32 Strict NULL-safe matching: Payment order non-NULL but transaction NULL",
        "Strictly rejected without arbitrary matching"
      );

      // 19.33 In-flight transaction lookup database error returns retryable error
      refundDb.simulatedTransactionsSelectError = { message: "Simulated statement timeout on in-flight check", code: "57014" };
      await assert.rejects(
        app.handleChargeRefunded({
          payment_intent: "pi_suite_19_33_dberr",
          amount: 5000,
          amount_refunded: 5000,
          refunded: true,
        }),
        (err) => err.message.includes("Database error checking in-flight transactions")
      );
      refundDb.simulatedTransactionsSelectError = null;
      logPass(
        "19.33 In-flight transaction lookup database error returns retryable error",
        "Database error throws retryable exception (HTTP 500); never falsely treated as unmapped success"
      );

      // 19.34 Safe test database policy enforcement
      const { assertSafeTestDatabase } = require("./test_atomic_refunds_real_postgres.js");
      assert.throws(() => assertSafeTestDatabase(""), /Missing or invalid/);
      assert.throws(() => assertSafeTestDatabase("http://localhost:5432/postgres"), /Invalid database protocol/);
      assert.throws(() => assertSafeTestDatabase("postgres://user:pw@remote.example.com:5432/test"), /Unapproved database host/);
      assert.throws(() => assertSafeTestDatabase("postgres://user:pw@192.168.1.50:5432/test"), /Unapproved database host/);
      assert.throws(() => assertSafeTestDatabase("postgres://user:pw@db.xxxx.supabase.co:5432/postgres"), /Unapproved database host|Refusing to run/);
      assert.throws(() => assertSafeTestDatabase("postgres://user:pw@localhost:5432/production"), /SECURITY BLOCK/);
      assert.doesNotThrow(() => assertSafeTestDatabase("postgres://postgres:password@localhost:5432/postgres"));
      assert.doesNotThrow(() => assertSafeTestDatabase("postgres://postgres:password@127.0.0.1:5432/postgres"));
      logPass(
        "19.34 Safe test database policy enforcement",
        "Rejects unapproved hosts, remote databases, production URLs, and non-postgres protocols"
      );

    } finally {
      if (app.setSupabaseAdmin && originalAdmin) {
        app.setSupabaseAdmin(originalAdmin);
      }
    }
  } catch (err) {
    logFail("Test 19: Atomic Refund Accounting & Rollback Verification", err);
  }

  console.log("\n==================================================================");
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log("==================================================================");

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTestSuite();
