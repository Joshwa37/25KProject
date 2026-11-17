/**
 * test_atomic_refunds_real_postgres.js
 *
 * Isolated Test Harness for Real PostgreSQL Database Verification (Phase 3C.6).
 * Executes against an actual PostgreSQL server using a dedicated disposable database,
 * two independent client connections, physical SQL transactions, and advisory locks.
 *
 * Safety Check:
 * - Refuses production or remote databases (blocks supabase.co, prod, production, etc.).
 * - If PostgreSQL is unavailable, reports UNVERIFIED and exits without claiming success.
 * - Never prints PASS unless the assertion physically executed against PostgreSQL and passed.
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

// Approved safe local test hosts
const APPROVED_TEST_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

// Safety guard: Inspect target connection string
function assertSafeTestDatabase(connectionString) {
  if (!connectionString || typeof connectionString !== "string") {
    throw new Error("[SECURITY BLOCK] Missing or invalid TEST_DATABASE_URL connection string.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(connectionString);
  } catch (err) {
    throw new Error(`[SECURITY BLOCK] Failed to parse TEST_DATABASE_URL: ${err.message}`);
  }

  // Must use postgres or postgresql protocol
  const protocol = parsedUrl.protocol.toLowerCase();
  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error(`[SECURITY BLOCK] Invalid database protocol '${protocol}'. Expected 'postgres:' or 'postgresql:'.`);
  }

  // Enforce approved local test host policy: reject unapproved remote hosts
  const hostname = parsedUrl.hostname.toLowerCase();
  if (!APPROVED_TEST_HOSTS.has(hostname)) {
    throw new Error(
      `[SECURITY BLOCK] Unapproved database host '${hostname}'. Tests may only execute against an approved local test host: ${Array.from(APPROVED_TEST_HOSTS).join(", ")}.`
    );
  }

  // String inspection against known remote/production markers
  const lower = connectionString.toLowerCase();
  if (
    lower.includes("supabase.co") ||
    lower.includes("pooler.supabase.com") ||
    lower.includes("production") ||
    (lower.includes("prod") && !lower.includes("test"))
  ) {
    throw new Error(
      `[SECURITY BLOCK] Refusing to run test harness against remote/production database URL.`
    );
  }

  // Database name in connection string must not be a production name
  const dbName = parsedUrl.pathname.replace(/^\//, "").toLowerCase();
  if (dbName === "production" || dbName === "prod" || (dbName.includes("prod") && !dbName.includes("test"))) {
    throw new Error(`[SECURITY BLOCK] Refusing to connect to target database name '${dbName}'.`);
  }

  return parsedUrl;
}

async function runRealPostgresVerification() {
  console.log("==================================================================");
  console.log("POSTGRESQL REAL DATABASE ATOMICITY & CONCURRENCY VERIFIER (Phase 3C.9)");
  console.log("==================================================================\n");

  // Strictly require TEST_DATABASE_URL. Do not fall back to DATABASE_URL.
  const connectionString = (process.env.TEST_DATABASE_URL || "").trim();

  if (!connectionString) {
    console.log("[STATUS: UNVERIFIED] No live test PostgreSQL instance configured.");
    console.log("-> TEST_DATABASE_URL environment variable is unset (DATABASE_URL fallback disabled).");
    console.log("-> Real PostgreSQL multi-instance concurrency and advisory locking status: UNVERIFIED.");
    console.log("-> No false PASS reported. Exiting cleanly.\n");
    console.log("To verify against a real PostgreSQL database, run:");
    console.log("  $env:TEST_DATABASE_URL=\"postgres://postgres:password@localhost:5432/postgres\"; node backend/scripts/test_atomic_refunds_real_postgres.js\n");
    console.log("==================================================================");
    console.log("REAL POSTGRESQL VERIFICATION: UNVERIFIED (LOCAL RUNNER)");
    console.log("==================================================================");
    process.exit(0);
  }

  // Enforce safety restrictions on connection string before attempting connection
  let parsedUrl;
  try {
    parsedUrl = assertSafeTestDatabase(connectionString);
  } catch (secErr) {
    console.error(secErr.message);
    console.log("\n==================================================================");
    console.log("REAL POSTGRESQL VERIFICATION: UNVERIFIED (SECURITY REJECTION)");
    console.log("==================================================================");
    process.exit(1);
  }

  let Client;
  try {
    Client = require("pg").Client;
  } catch (err) {
    console.log("[STATUS: UNVERIFIED] The 'pg' npm package is not installed in backend.");
    console.log("-> Real PostgreSQL connection cannot be initialized without 'pg'.");
    console.log("-> Real PostgreSQL multi-instance concurrency status: UNVERIFIED.\n");
    process.exit(0);
  }

  // Connect to administrative database to create dedicated disposable test database
  const adminClient = new Client({ connectionString });
  const disposableDbName = `arishu_test_disposable_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  let disposableDbCreated = false;

  let client1 = null;
  let client2 = null;

  try {
    await adminClient.connect();
    console.log("[CONNECTED] Connected to PostgreSQL administrative instance.");

    // Verify connected server identity and safety before creating anything
    const identityRes = await adminClient.query(`
      SELECT
        current_database() AS connected_db,
        current_user AS connected_user,
        inet_server_addr() AS server_addr,
        inet_server_port() AS server_port,
        version() AS pg_version;
    `);
    const identity = identityRes.rows[0];
    const serverAddr = identity.server_addr ? String(identity.server_addr) : "127.0.0.1"; // null if unix domain socket

    console.log(`[VERIFY HOST] Connected to database '${identity.connected_db}' on host '${serverAddr}' as user '${identity.connected_user}'.`);

    // Verify server address is safe local loopback or unix socket
    if (identity.server_addr && !["127.0.0.1", "::1"].includes(String(identity.server_addr))) {
      throw new Error(`[SECURITY BLOCK] Connected PostgreSQL server address '${identity.server_addr}' is not local loopback.`);
    }

    // Create a genuinely isolated disposable database
    console.log(`[PROVISION] Creating dedicated disposable test database: ${disposableDbName}`);
    await adminClient.query(`CREATE DATABASE "${disposableDbName}";`);
    disposableDbCreated = true;

    // Parse base URL and construct connection to disposable database
    const connParsed = new URL(connectionString);
    connParsed.pathname = `/${disposableDbName}`;
    const disposableConnectionString = connParsed.toString();

    client1 = new Client({ connectionString: disposableConnectionString });
    client2 = new Client({ connectionString: disposableConnectionString });

    await client1.connect();
    await client2.connect();
    console.log("[CONNECTED] Client 1 and Client 2 connected independently to disposable database.\n");

    // Provision base schema in isolated database
    console.log("[SETUP] Provisioning prerequisite tables in disposable public schema...");
    await client1.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
      END $$;

      CREATE TABLE public.campaigns (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        creator_id UUID,
        title TEXT,
        raised_amount NUMERIC(12,2) DEFAULT 0,
        backers_count INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE public.payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        campaign_id UUID,
        creator_id UUID,
        donor_id UUID,
        donor_name TEXT,
        donor_email TEXT,
        donor_country TEXT,
        donor_state TEXT,
        donor_city TEXT,
        currency TEXT DEFAULT 'USD',
        amount NUMERIC(12,2) NOT NULL,
        platform_fee NUMERIC(12,2) DEFAULT 0,
        amount_to_creator NUMERIC(12,2),
        accounting_amount NUMERIC(12,2) NOT NULL,
        accounting_currency TEXT DEFAULT 'USD',
        refunded_amount NUMERIC(12,2) DEFAULT 0,
        refunded_accounting_amount NUMERIC(12,2) DEFAULT 0,
        payment_gateway TEXT DEFAULT 'stripe',
        gateway_payment_id TEXT,
        stripe_payment_intent_id TEXT,
        gateway_order_id TEXT,
        status TEXT NOT NULL DEFAULT 'success',
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE public.payment_transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        campaign_id UUID,
        creator_id UUID,
        donor_id UUID,
        donor_name TEXT,
        donor_email TEXT,
        donor_country TEXT,
        donor_state TEXT,
        donor_city TEXT,
        currency TEXT DEFAULT 'USD',
        amount NUMERIC(12,2) NOT NULL,
        platform_fee NUMERIC(12,2) DEFAULT 0,
        amount_to_creator NUMERIC(12,2),
        accounting_amount NUMERIC(12,2) NOT NULL,
        accounting_currency TEXT DEFAULT 'USD',
        refunded_amount NUMERIC(12,2) DEFAULT 0,
        refunded_accounting_amount NUMERIC(12,2) DEFAULT 0,
        payment_gateway TEXT DEFAULT 'stripe',
        gateway_payment_id TEXT,
        stripe_payment_intent_id TEXT,
        gateway_order_id TEXT,
        status TEXT NOT NULL DEFAULT 'captured',
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Apply the actual migration file
    const migrationPath = path.join(__dirname, "../../supabase/migrations/20261117_0016_atomic_charge_refunds.sql");
    const migrationSql = fs.readFileSync(migrationPath, "utf8");
    await client1.query(migrationSql);
    console.log("[MIGRATION] Migration 20261117_0016_atomic_charge_refunds.sql applied successfully.\n");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 1: Failure after payments update rolls back all changes
    // ─────────────────────────────────────────────────────────────────
    console.log("--- Scenario 1: Failure after payments update rolls back all changes ---");
    const camp1Res = await client1.query(`
      INSERT INTO public.campaigns (raised_amount, backers_count) VALUES (1000, 10) RETURNING id;
    `);
    const camp1Id = camp1Res.rows[0].id;

    const pay1Res = await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_1', 'success') RETURNING id;
    `, [camp1Id]);
    const pay1Id = pay1Res.rows[0].id;

    const txn1Res = await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_1', 'captured') RETURNING id;
    `, [camp1Id]);

    // Snapshot before
    const beforePay1 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE id = $1`, [pay1Id])).rows[0];
    assert.strictEqual(beforePay1.status, "success");
    assert.strictEqual(Number(beforePay1.refunded_accounting_amount), 0);

    // Simulate failure inside a multi-statement transaction after payments update
    let scen1RolledBack = false;
    try {
      await client1.query("BEGIN;");
      await client1.query(`UPDATE public.payments SET status = 'partially_refunded', refunded_accounting_amount = 50 WHERE id = $1;`, [pay1Id]);
      // Trigger intentional error before commit
      await client1.query(`SELECT 1 FROM non_existent_table_for_rollback_test;`);
      await client1.query("COMMIT;");
    } catch (err) {
      await client1.query("ROLLBACK;");
      scen1RolledBack = true;
    }
    assert.strictEqual(scen1RolledBack, true, "Transaction must fail and roll back");

    // Assert after state
    const afterPay1 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE id = $1`, [pay1Id])).rows[0];
    assert.strictEqual(afterPay1.status, "success", "Payment status rolled back to 'success'");
    assert.strictEqual(Number(afterPay1.refunded_accounting_amount), 0, "Payment refund rolled back to 0");
    console.log("[PASS] Scenario 1: Physical rollback verified after payments update failure.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 2: Failure after transaction update rolls back all changes
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 2: Failure after transaction update rolls back all changes ---");
    let scen2RolledBack = false;
    try {
      await client1.query("BEGIN;");
      await client1.query(`UPDATE public.payments SET status = 'partially_refunded', refunded_accounting_amount = 50 WHERE id = $1;`, [pay1Id]);
      await client1.query(`UPDATE public.payment_transactions SET status = 'partially_refunded', refunded_accounting_amount = 50 WHERE id = $1;`, [txn1Res.rows[0].id]);
      // Trigger error before campaign update
      await client1.query(`SELECT 1/0;`);
      await client1.query("COMMIT;");
    } catch (err) {
      await client1.query("ROLLBACK;");
      scen2RolledBack = true;
    }
    assert.strictEqual(scen2RolledBack, true);

    const afterPay2 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE id = $1`, [pay1Id])).rows[0];
    const afterTxn2 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payment_transactions WHERE id = $1`, [txn1Res.rows[0].id])).rows[0];
    assert.strictEqual(afterPay2.status, "success");
    assert.strictEqual(Number(afterPay2.refunded_accounting_amount), 0);
    assert.strictEqual(afterTxn2.status, "captured");
    assert.strictEqual(Number(afterTxn2.refunded_accounting_amount), 0);
    console.log("[PASS] Scenario 2: Physical rollback verified after transaction update failure.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 3: Failure during campaign update rolls back all changes
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 3: Failure during campaign update rolls back all changes ---");
    // Invoke record_charge_refund where campaign row is missing
    const payGhostRes = await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES (gen_random_uuid(), 100, 100, 'pi_ghost_camp', 'success') RETURNING id;
    `);
    const payGhostId = payGhostRes.rows[0].id;

    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ((SELECT campaign_id FROM public.payments WHERE id = $1), 100, 100, 'pi_ghost_camp', 'captured');
    `, [payGhostId]);

    let scen3Failed = false;
    try {
      await client1.query(`SELECT public.record_charge_refund('pi_ghost_camp', 10000, 5000, false);`);
    } catch (err) {
      scen3Failed = true;
      assert.ok(err.message.includes("Campaign") && err.message.includes("not found"), "Error must state campaign not found");
    }
    assert.strictEqual(scen3Failed, true);

    // Verify payments row was rolled back
    const afterGhostPay = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE id = $1`, [payGhostId])).rows[0];
    assert.strictEqual(afterGhostPay.status, "success", "Payment status rolled back to 'success'");
    assert.strictEqual(Number(afterGhostPay.refunded_accounting_amount), 0);
    console.log("[PASS] Scenario 3: Campaign update failure triggers full transaction rollback in RPC.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 4: Legacy Payment-Only vs Mismatched Transaction Handling
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 4: Legacy Payment-Only vs Mismatched Transaction Handling ---");
    // 4A: Legacy payment-only record without transaction row succeeds atomically
    const camp4Res = await client1.query(`
      INSERT INTO public.campaigns (raised_amount, backers_count) VALUES (500, 5) RETURNING id;
    `);
    const camp4Id = camp4Res.rows[0].id;

    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_legacy_no_txn', 'success');
    `, [camp4Id]);

    const legacyRes = (await client1.query(`
      SELECT public.record_charge_refund('pi_legacy_no_txn', 10000, 5000, false);
    `)).rows[0].record_charge_refund;

    assert.strictEqual(legacyRes.success, true);
    assert.strictEqual(legacyRes.legacy_reconciliation, true);
    assert.strictEqual(legacyRes.transaction_updated, false);
    assert.strictEqual(legacyRes.action, "partially_refunded");

    const afterLegacyPay = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE gateway_payment_id = 'pi_legacy_no_txn'`)).rows[0];
    const afterLegacyCamp = (await client1.query(`SELECT raised_amount FROM public.campaigns WHERE id = $1`, [camp4Id])).rows[0];
    assert.strictEqual(afterLegacyPay.status, "partially_refunded");
    assert.strictEqual(Number(afterLegacyPay.refunded_accounting_amount), 50);
    assert.strictEqual(Number(afterLegacyCamp.raised_amount), 450);
    console.log("[PASS] Scenario 4A: Legacy payment-only record updated atomically with legacy_reconciliation flag.");

    // 4B: Payment with mismatched transaction row fails closed and rolls back
    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_mismatched_txn', 'success');
    `, [camp1Id]);

    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_mismatched_txn', 'captured');
    `, [camp4Id]); // Different campaign ID!

    let mismatchFailed = false;
    try {
      await client1.query(`SELECT public.record_charge_refund('pi_mismatched_txn', 10000, 5000, false);`);
    } catch (err) {
      mismatchFailed = true;
      assert.ok(err.message.includes("No payment_transactions record found"));
    }
    assert.strictEqual(mismatchFailed, true);
    console.log("[PASS] Scenario 4B: Mismatched transaction row fails closed with physical rollback.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 5: Duplicate and out-of-order refunds do not change balances twice
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 5: Duplicate and out-of-order refunds do not change balances twice ---");
    const camp5Res = await client1.query(`
      INSERT INTO public.campaigns (raised_amount, backers_count) VALUES (500, 5) RETURNING id;
    `);
    const camp5Id = camp5Res.rows[0].id;

    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_5', 'success');
    `, [camp5Id]);

    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_5', 'captured');
    `, [camp5Id]);

    // Initial $30 partial refund
    const refund1 = (await client1.query(`SELECT public.record_charge_refund('pi_scen_5', 10000, 3000, false);`)).rows[0].record_charge_refund;
    assert.strictEqual(refund1.action, "partially_refunded");
    assert.strictEqual(Number(refund1.target_cumulative_refund_usd), 30);

    const camp5After1 = (await client1.query(`SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp5Id])).rows[0];
    assert.strictEqual(Number(camp5After1.raised_amount), 470);
    assert.strictEqual(camp5After1.backers_count, 5);

    // Duplicate $30 delivery
    const dupRefund = (await client1.query(`SELECT public.record_charge_refund('pi_scen_5', 10000, 3000, false);`)).rows[0].record_charge_refund;
    assert.strictEqual(dupRefund.action, "already_refunded");

    const camp5AfterDup = (await client1.query(`SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp5Id])).rows[0];
    assert.strictEqual(Number(camp5AfterDup.raised_amount), 470, "Campaign raised amount unchanged on duplicate refund");

    // Out-of-order stale delivery ($20 arriving after $30)
    const staleRefund = (await client1.query(`SELECT public.record_charge_refund('pi_scen_5', 10000, 2000, false);`)).rows[0].record_charge_refund;
    assert.strictEqual(staleRefund.action, "already_refunded");

    const camp5AfterStale = (await client1.query(`SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp5Id])).rows[0];
    assert.strictEqual(Number(camp5AfterStale.raised_amount), 470, "Campaign raised amount unchanged on stale refund");
    console.log("[PASS] Scenario 5: Duplicate and out-of-order refunds verified with zero double deduction.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 6: Deterministic Real PostgreSQL Concurrency Verification (Phase 3C.9)
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 6: Deterministic advisory lock concurrency verification (2 connections) ---");
    const camp6Res = await client1.query(`
      INSERT INTO public.campaigns (raised_amount, backers_count) VALUES (1000, 10) RETURNING id;
    `);
    const camp6Id = camp6Res.rows[0].id;

    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_6_det', 'success');
    `, [camp6Id]);

    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 100, 100, 'pi_scen_6_det', 'captured');
    `, [camp6Id]);

    // Inspect session PIDs for Connection A and Connection B
    const pidA = (await client1.query("SELECT pg_backend_pid() AS pid;")).rows[0].pid;
    const pidB = (await client2.query("SELECT pg_backend_pid() AS pid;")).rows[0].pid;
    assert.ok(pidA && pidB && pidA !== pidB, "Connection A and Connection B must have distinct session PIDs");
    console.log(`[SESSION IDENTITIES] Connection A PID: ${pidA} | Connection B PID: ${pidB}`);

    // Step 1: Connection A begins transaction and acquires the exact advisory lock
    await client1.query("BEGIN;");
    await client1.query("SELECT pg_advisory_xact_lock(hashtext('pi_scen_6_det')::bigint);");
    console.log(`[LOCK ACQUIRED] Connection A (PID ${pidA}) acquired pg_advisory_xact_lock for 'pi_scen_6_det'.`);

    // Step 2: Connection B attempts to execute record_charge_refund for that same payment intent
    let bCompleted = false;
    let bResult = null;
    let bError = null;

    const bPromise = (async () => {
      try {
        const res = await client2.query(
          `SELECT public.record_charge_refund('pi_scen_6_det', 10000, 5000, false);`
        );
        bResult = res.rows[0].record_charge_refund;
        bCompleted = true;
        return bResult;
      } catch (err) {
        bError = err;
        bCompleted = true;
        throw err;
      }
    })();

    // Step 3: Verify Connection B is specifically waiting for the advisory lock held by Connection A
    // Poll pg_stat_activity with bounded timeout (up to 3000ms) to observe lock wait state
    const pollStart = Date.now();
    let bLockObserved = false;
    let waitActivity = null;

    while (Date.now() - pollStart < 3000) {
      if (bCompleted) break;
      const actRes = await client1.query(`
        SELECT
          pid,
          wait_event_type,
          wait_event,
          state,
          pg_blocking_pids(pid) AS blocking_pids
        FROM pg_stat_activity
        WHERE pid = $1;
      `, [pidB]);

      if (actRes.rows.length > 0) {
        const row = actRes.rows[0];
        const blockingPids = row.blocking_pids || [];
        if (
          row.wait_event_type === "Lock" &&
          row.wait_event === "advisory" &&
          blockingPids.includes(pidA)
        ) {
          bLockObserved = true;
          waitActivity = row;
          break;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    assert.strictEqual(bCompleted, false, "Connection B must remain blocked while Connection A holds advisory lock");
    assert.strictEqual(bLockObserved, true, `Connection B (PID ${pidB}) must be specifically blocked by Connection A (PID ${pidA}) on advisory lock`);
    assert.strictEqual(waitActivity.wait_event_type, "Lock", "Wait event type must be 'Lock'");
    assert.strictEqual(waitActivity.wait_event, "advisory", "Wait event must be 'advisory'");
    assert.ok(waitActivity.blocking_pids.includes(pidA), `pg_blocking_pids(${pidB}) must contain Connection A PID (${pidA})`);

    // Verify pg_locks catalog state: Connection A holds granted=true, Connection B holds granted=false
    const locksRes = await client1.query(`
      SELECT pid, locktype, mode, granted
      FROM pg_locks
      WHERE locktype = 'advisory' AND pid IN ($1, $2);
    `, [pidA, pidB]);

    const lockA = locksRes.rows.find((l) => l.pid === pidA);
    const lockB = locksRes.rows.find((l) => l.pid === pidB);
    assert.ok(lockA && lockA.granted === true, "Connection A must hold granted advisory lock in pg_locks");
    assert.ok(lockB && lockB.granted === false, "Connection B must hold ungranted (waiting) advisory lock in pg_locks");
    console.log(`[BLOCKED VERIFIED] Connection B (PID ${pidB}) confirmed waiting specifically on lock held by Connection A (PID ${pidA}).`);

    // Step 4: Release Connection A's lock by committing the transaction
    await client1.query("COMMIT;");
    console.log(`[LOCK RELEASED] Connection A (PID ${pidA}) committed transaction, releasing advisory lock.`);

    // Step 5: Verify Connection B completes successfully with a bounded timeout (max 5000ms)
    const boundedTimeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timeout: Connection B did not unblock after Connection A released advisory lock")), 5000)
    );
    await Promise.race([bPromise, boundedTimeout]);

    assert.strictEqual(bCompleted, true, "Connection B must finish execution after Connection A releases lock");
    assert.strictEqual(bError, null, "Connection B must not encounter any error");
    assert.strictEqual(bResult.success, true);
    assert.strictEqual(bResult.action, "partially_refunded");
    assert.strictEqual(Number(bResult.target_cumulative_refund_usd), 50);
    console.log("[PASS] Connection B unblocked and processed $50 refund atomically.");

    // Step 6: Verify the payment, transaction, and campaign balances reflect exactly one refund
    const finalPay6 = (await client1.query(
      `SELECT status, refunded_accounting_amount FROM public.payments WHERE gateway_payment_id = 'pi_scen_6_det'`
    )).rows[0];
    const finalTxn6 = (await client1.query(
      `SELECT status, refunded_accounting_amount FROM public.payment_transactions WHERE gateway_payment_id = 'pi_scen_6_det'`
    )).rows[0];
    const finalCamp6 = (await client1.query(
      `SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp6Id]
    )).rows[0];

    assert.strictEqual(finalPay6.status, "partially_refunded");
    assert.strictEqual(Number(finalPay6.refunded_accounting_amount), 50);
    assert.strictEqual(finalTxn6.status, "partially_refunded");
    assert.strictEqual(Number(finalTxn6.refunded_accounting_amount), 50);
    assert.strictEqual(Number(finalCamp6.raised_amount), 950, "Campaign raised amount must be 950 (1000 - 50 = 950)");
    assert.strictEqual(finalCamp6.backers_count, 10, "Backers count unchanged on partial refund");
    console.log("[PASS] Step 6: Payment, transaction, and campaign balances reflect exactly one refund ($50).");

    // Step 7: Verify duplicate delivery does not deduct the campaign balance again
    const dupRes6 = (await client2.query(
      `SELECT public.record_charge_refund('pi_scen_6_det', 10000, 5000, false);`
    )).rows[0].record_charge_refund;

    assert.strictEqual(dupRes6.action, "already_refunded");
    const finalCamp6Dup = (await client1.query(
      `SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp6Id]
    )).rows[0];
    assert.strictEqual(Number(finalCamp6Dup.raised_amount), 950, "Campaign raised amount must remain 950 on duplicate");
    assert.strictEqual(finalCamp6Dup.backers_count, 10, "Backers count must remain 10 on duplicate");
    console.log("[PASS] Step 7: Duplicate delivery returned 'already_refunded' with zero duplicate balance deduction.");
    console.log("[PASS] Scenario 6: Deterministic advisory lock concurrency verified across 2 independent connections.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 7: Retry after a failed transaction applies the refund exactly once
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 7: Retry after a failed transaction applies the refund exactly once ---");
    // Complete refund on pi_scen_1 (which was rolled back in Scenario 1 and 2)
    const retryRes = (await client1.query(`SELECT public.record_charge_refund('pi_scen_1', 10000, 10000, true);`)).rows[0].record_charge_refund;
    assert.strictEqual(retryRes.action, "refunded");

    const finalPay1 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE id = $1`, [pay1Id])).rows[0];
    const finalTxn1 = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payment_transactions WHERE id = $1`, [txn1Res.rows[0].id])).rows[0];
    const finalCamp1 = (await client1.query(`SELECT raised_amount, backers_count FROM public.campaigns WHERE id = $1`, [camp1Id])).rows[0];

    assert.strictEqual(finalPay1.status, "refunded");
    assert.strictEqual(Number(finalPay1.refunded_accounting_amount), 100);
    assert.strictEqual(finalTxn1.status, "refunded");
    assert.strictEqual(Number(finalTxn1.refunded_accounting_amount), 100);
    assert.strictEqual(Number(finalCamp1.raised_amount), 900); // 1000 - 100
    assert.strictEqual(finalCamp1.backers_count, 9); // Decremented by 1 on full refund
    console.log("[PASS] Scenario 7: Retry applied refund atomically across all 3 tables exactly once.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 8: Strict NULL-Safe Transaction Matching (Phase 3C.7)
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 8: Strict NULL-safe transaction matching ---");
    // 8.1 Both campaign_id and gateway_order_id NULL on both payment and transaction -> MATCHES
    await client1.query(`
      INSERT INTO public.payments (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES (NULL, NULL, 50, 50, 'pi_scen_8_both_null', 'success');
    `);
    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES (NULL, NULL, 50, 50, 'pi_scen_8_both_null', 'captured');
    `);
    const res8_1 = (await client1.query(`SELECT public.record_charge_refund('pi_scen_8_both_null', 5000, 5000, true);`)).rows[0].record_charge_refund;
    assert.strictEqual(res8_1.action, "refunded");
    console.log("[PASS] Scenario 8.1: Both campaign_id and order_id NULL matches strictly.");

    // 8.2 Payment has NULL campaign_id, but transaction has non-NULL campaign_id -> FAILS (rollback)
    await client1.query(`
      INSERT INTO public.payments (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES (NULL, 'cs_scen_8_2', 50, 50, 'pi_scen_8_null_mismatch', 'success');
    `);
    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 'cs_scen_8_2', 50, 50, 'pi_scen_8_null_mismatch', 'captured');
    `, [camp1Id]);
    let scen8_2Failed = false;
    try {
      await client1.query(`SELECT public.record_charge_refund('pi_scen_8_null_mismatch', 5000, 5000, true);`);
    } catch (err) {
      scen8_2Failed = true;
      assert.ok(err.message.includes("No payment_transactions record found"));
    }
    assert.strictEqual(scen8_2Failed, true, "Must fail closed when payment has NULL campaign but transaction has non-NULL campaign");
    console.log("[PASS] Scenario 8.2: NULL campaign on payment does not match non-NULL campaign on transaction.");

    // 8.3 Payment has non-NULL order_id, transaction has NULL order_id -> FAILS (rollback)
    await client1.query(`
      INSERT INTO public.payments (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, 'cs_scen_8_3_order', 50, 50, 'pi_scen_8_order_mismatch', 'success');
    `, [camp1Id]);
    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, gateway_order_id, amount, accounting_amount, gateway_payment_id, status)
      VALUES ($1, NULL, 50, 50, 'pi_scen_8_order_mismatch', 'captured');
    `, [camp1Id]);
    let scen8_3Failed = false;
    try {
      await client1.query(`SELECT public.record_charge_refund('pi_scen_8_order_mismatch', 5000, 5000, true);`);
    } catch (err) {
      scen8_3Failed = true;
      assert.ok(err.message.includes("No payment_transactions record found"));
    }
    assert.strictEqual(scen8_3Failed, true, "Must fail closed when order IDs do not match NULL-safely");
    console.log("[PASS] Scenario 8.3: Order ID mismatch rejected strictly.");

    // ─────────────────────────────────────────────────────────────────
    // SCENARIO 9: Legacy Payment Backfill & Dual-Ledger Reconciliation
    // ─────────────────────────────────────────────────────────────────
    console.log("\n--- Scenario 9: Legacy Payment Backfill & Dual-Ledger Reconciliation ---");
    // 9.1 Seed 9 historical legacy payment records with NO payment_transactions rows
    const camp9Res = await client1.query(`
      INSERT INTO public.campaigns (raised_amount, backers_count) VALUES (25000, 9) RETURNING id;
    `);
    const camp9Id = camp9Res.rows[0].id;

    // Legacy rows matching production distribution
    const legacyPayments = [
      { amount: 100, curr: 'USD', status: 'success', gw: 'pi_leg_1', pi: 'pi_leg_1' },
      { amount: 10, curr: 'USD', status: 'success', gw: 'pi_leg_2', pi: 'pi_leg_2' },
      { amount: 100, curr: 'USD', status: 'success', gw: 'pi_leg_3', pi: 'pi_leg_3' },
      { amount: 19973, curr: 'USD', status: 'success', gw: 'pi_leg_4', pi: 'pi_leg_4' },
      { amount: 10000, curr: 'INR', status: 'success', gw: 'pi_leg_5', pi: 'pi_leg_5' },
      { amount: 1.56, curr: 'USD', status: 'success', gw: 'pi_leg_6', pi: 'pi_leg_6' },
      { amount: 1000, curr: 'USD', status: 'success', gw: 'pi_leg_7', pi: 'pi_leg_7' },
      { amount: 100, curr: 'USD', status: 'success', gw: 'pi_leg_8', pi: 'pi_leg_8' },
      { amount: 10, curr: 'USD', status: 'success', gw: 'pi_leg_9', pi: 'pi_leg_9' },
    ];

    for (const lp of legacyPayments) {
      await client1.query(`
        INSERT INTO public.payments (
          campaign_id, amount, currency, accounting_amount, gateway_payment_id, stripe_payment_intent_id, status
        ) VALUES ($1, $2, $3, $2, $4, $5, $6);
      `, [camp9Id, lp.amount, lp.curr, lp.gw, lp.pi, lp.status]);
    }

    // 9.2 Seed 1 modern payment that ALREADY has a matching transaction
    const modernGw = 'pi_modern_already_present';
    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, currency, accounting_amount, gateway_payment_id, stripe_payment_intent_id, status)
      VALUES ($1, 50, 'USD', 50, $2, $2, 'success');
    `, [camp9Id, modernGw]);
    await client1.query(`
      INSERT INTO public.payment_transactions (campaign_id, amount, currency, accounting_amount, gateway_payment_id, stripe_payment_intent_id, status)
      VALUES ($1, 50, 'USD', 50, $2, $2, 'captured');
    `, [camp9Id, modernGw]);

    // 9.3 Count before backfill
    const txnCountBefore = Number((await client1.query(`SELECT COUNT(*) FROM public.payment_transactions WHERE campaign_id = $1`, [camp9Id])).rows[0].count);
    assert.strictEqual(txnCountBefore, 1, "Only 1 transaction exists before backfill");

    // 9.4 Apply migration 20261118_0017_backfill_legacy_payment_transactions.sql
    const backfillMigrationPath = path.join(__dirname, "../../supabase/migrations/20261118_0017_backfill_legacy_payment_transactions.sql");
    const backfillSql = fs.readFileSync(backfillMigrationPath, "utf8");
    await client1.query(backfillSql);

    // 9.5 Count after backfill
    const txnCountAfter = Number((await client1.query(`SELECT COUNT(*) FROM public.payment_transactions WHERE campaign_id = $1`, [camp9Id])).rows[0].count);
    assert.strictEqual(txnCountAfter, 10, "All 9 legacy payments reconciled into payment_transactions (total: 10)");

    // 9.6 Assert modern payment transaction was NOT duplicated
    const modernCount = Number((await client1.query(`SELECT COUNT(*) FROM public.payment_transactions WHERE gateway_payment_id = $1`, [modernGw])).rows[0].count);
    assert.strictEqual(modernCount, 1, "Modern transaction was not duplicated");

    // 9.7 Idempotency: re-running migration 0017 produces 0 new rows
    await client1.query(backfillSql);
    const txnCountAfterSecondRun = Number((await client1.query(`SELECT COUNT(*) FROM public.payment_transactions WHERE campaign_id = $1`, [camp9Id])).rows[0].count);
    assert.strictEqual(txnCountAfterSecondRun, 10, "Idempotent re-run produced 0 duplicate rows");

    // 9.8 Verify non-pi gateway ID does not copy into stripe_payment_intent_id
    const nonPiGw = 'pay_razorpay_legacy_test';
    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, currency, accounting_amount, payment_gateway, gateway_payment_id, stripe_payment_intent_id, status)
      VALUES ($1, 200, 'INR', 200, 'razorpay', $2, NULL, 'success');
    `, [camp9Id, nonPiGw]);

    // 9.9 Verify payment with NO reliable identifiers is excluded from auto-backfill (preserved for manual reconciliation)
    await client1.query(`
      INSERT INTO public.payments (campaign_id, amount, currency, accounting_amount, payment_gateway, gateway_payment_id, stripe_payment_intent_id, gateway_order_id, status)
      VALUES ($1, 75, 'USD', 75, 'manual', NULL, NULL, NULL, 'success');
    `, [camp9Id]);

    await client1.query(backfillSql);

    const nonPiTxn = (await client1.query(`
      SELECT gateway_payment_id, stripe_payment_intent_id FROM public.payment_transactions WHERE gateway_payment_id = $1
    `, [nonPiGw])).rows[0];
    assert.strictEqual(nonPiTxn.gateway_payment_id, nonPiGw);
    assert.strictEqual(nonPiTxn.stripe_payment_intent_id, null, "Non-pi gateway ID must NOT be copied into stripe_payment_intent_id");

    const unmappedTxnCount = Number((await client1.query(`
      SELECT COUNT(*) FROM public.payment_transactions WHERE amount = 75 AND payment_gateway = 'manual'
    `)).rows[0].count);
    assert.strictEqual(unmappedTxnCount, 0, "Record without reliable identifiers must NOT be auto-backfilled");

    // 9.10 Verify reconciled dual-ledger refund on one of the backfilled legacy records
    const refundRes = (await client1.query(`
      SELECT public.record_charge_refund('pi_leg_1', 10000, 10000, false);
    `)).rows[0].record_charge_refund;
    assert.strictEqual(refundRes.success, true);
    assert.strictEqual(refundRes.action, "refunded");
    assert.strictEqual(refundRes.transaction_updated, true);
    assert.strictEqual(refundRes.legacy_reconciliation, false, "Reconciled legacy payment now updates both ledgers!");

    const postRefundTxn = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payment_transactions WHERE gateway_payment_id = 'pi_leg_1'`)).rows[0];
    const postRefundPay = (await client1.query(`SELECT status, refunded_accounting_amount FROM public.payments WHERE gateway_payment_id = 'pi_leg_1'`)).rows[0];
    assert.strictEqual(postRefundTxn.status, "refunded");
    assert.strictEqual(Number(postRefundTxn.refunded_accounting_amount), 100);
    assert.strictEqual(postRefundPay.status, "refunded");
    assert.strictEqual(Number(postRefundPay.refunded_accounting_amount), 100);
    console.log("[PASS] Scenario 9: Legacy payment backfill verified (all 9 reconciled, manual records preserved, non-pi IDs safe, 0 duplicates, dual-ledger refund operational).");

    console.log("\n==================================================================");
    console.log("REAL POSTGRESQL VERIFICATION: ALL 9 SCENARIOS PASSED (VERIFIED)");
    console.log("==================================================================");

  } catch (err) {
    console.error("[ERROR] Real PostgreSQL verification encountered failure:", err.message || err);
    console.log("\n==================================================================");
    console.log("REAL POSTGRESQL VERIFICATION: UNVERIFIED");
    console.log("==================================================================");
    process.exit(1);
  } finally {
    if (client1) try { await client1.end(); } catch (_) { }
    if (client2) try { await client2.end(); } catch (_) { }

    // Clean up disposable database ONLY if this execution successfully created it
    if (adminClient) {
      if (disposableDbCreated) {
        try {
          console.log(`\n[CLEANUP] Dropping disposable test database created by this run: ${disposableDbName}`);
          await adminClient.query(`
            SELECT pg_terminate_backend(pid)
            FROM pg_stat_activity
            WHERE datname = $1 AND pid <> pg_backend_pid();
          `, [disposableDbName]);
          await adminClient.query(`DROP DATABASE IF EXISTS "${disposableDbName}";`);
          console.log("[CLEANUP] Disposable test database dropped cleanly.");
        } catch (dropErr) {
          console.warn(`[CLEANUP WARNING] Could not drop ${disposableDbName}:`, dropErr.message);
        }
      } else {
        console.log("\n[CLEANUP] No disposable database was created by this execution; skipping drop.");
      }
      try { await adminClient.end(); } catch (_) { }
    }
  }
}

if (require.main === module) {
  runRealPostgresVerification();
}

module.exports = { runRealPostgresVerification, assertSafeTestDatabase, APPROVED_TEST_HOSTS };
