/**
 * Regression Suite: PostgreSQL Test Runner Process Lifecycle & Exit Code Resolution
 *
 * Verifies:
 * 1. resolveRunnerExitCode returns non-zero on spawn failure (child.error).
 * 2. resolveRunnerExitCode returns non-zero on termination by signal (child.signal).
 * 3. resolveRunnerExitCode returns the exact non-zero exit code on process failure.
 * 4. resolveRunnerExitCode returns 0 strictly when child.status === 0 and no error/signal occurred.
 * 5. Abnormal/null states return exit code 1.
 * 6. Real spawn of non-existent binary produces child.error and resolves to code 1.
 * 7. Real child exiting with code 42 resolves to code 42.
 * 8. Real child exiting with code 0 resolves to code 0.
 * 9. findAvailableLocalPort resolves an open local port on 127.0.0.1.
 * 10. findAvailableLocalPort detects port conflict and binds next available port.
 * 11. findAvailableLocalPort fails closed if local range exhausted (never falls back to remote).
 */

import assert from "assert";
import net from "net";
import { spawnSync } from "child_process";
import { resolveRunnerExitCode, findAvailableLocalPort } from "./run_atomic_refunds_with_local_pg.mjs";

console.log("==================================================================");
console.log("REGRESSION SUITE: TEST RUNNER PROCESS LIFECYCLE & PORT CONFLICTS");
console.log("==================================================================\n");

async function runTests() {
  // ─────────────────────────────────────────────────────────────────
  // Unit Tests: resolveRunnerExitCode()
  // ─────────────────────────────────────────────────────────────────
  console.log("--- 1. Spawn Failure (child.error) ---");
  const spawnFailureResult = {
    error: new Error("spawn node ENOENT"),
    status: null,
    signal: null,
  };
  assert.strictEqual(resolveRunnerExitCode(spawnFailureResult), 1);
  console.log("[PASS] 1. Spawn failure returns exit code 1.\n");

  console.log("--- 2. Process Terminated by Signal (child.signal) ---");
  const signalTerminatedResult = {
    error: undefined,
    status: null,
    signal: "SIGTERM",
  };
  assert.strictEqual(resolveRunnerExitCode(signalTerminatedResult), 1);
  const sigkillResult = {
    error: undefined,
    status: null,
    signal: "SIGKILL",
  };
  assert.strictEqual(resolveRunnerExitCode(sigkillResult), 1);
  console.log("[PASS] 2. Signal termination returns exit code 1.\n");

  console.log("--- 3. Non-Zero Exit Status (child.status > 0) ---");
  assert.strictEqual(resolveRunnerExitCode({ status: 1, signal: null }), 1);
  assert.strictEqual(resolveRunnerExitCode({ status: 2, signal: null }), 2);
  assert.strictEqual(resolveRunnerExitCode({ status: 42, signal: null }), 42);
  assert.strictEqual(resolveRunnerExitCode({ status: 127, signal: null }), 127);
  console.log("[PASS] 3. Non-zero exit status preserves the non-zero status code.\n");

  console.log("--- 4. Successful Completion (child.status === 0) ---");
  const successResult = {
    error: undefined,
    status: 0,
    signal: null,
  };
  assert.strictEqual(resolveRunnerExitCode(successResult), 0);
  console.log("[PASS] 4. child.status === 0 returns 0 strictly.\n");

  console.log("--- 5. Abnormal State (missing status, null, undefined) ---");
  assert.strictEqual(resolveRunnerExitCode(null), 1);
  assert.strictEqual(resolveRunnerExitCode(undefined), 1);
  assert.strictEqual(resolveRunnerExitCode({ status: null, signal: null }), 1);
  console.log("[PASS] 5. Abnormal/null states return exit code 1.\n");

  // ─────────────────────────────────────────────────────────────────
  // Integration Tests: Real Child Process Spawning
  // ─────────────────────────────────────────────────────────────────
  console.log("--- 6. Real Spawn: Non-existent Command (spawn failure) ---");
  const nonExistent = spawnSync("this_executable_does_not_exist_at_all_12345");
  assert.ok(nonExistent.error, "Must produce child.error for missing executable");
  assert.strictEqual(resolveRunnerExitCode(nonExistent), 1);
  console.log("[PASS] 6. Real non-existent binary produces child.error and resolves to code 1.\n");

  console.log("--- 7. Real Spawn: Process Exiting With Non-Zero (code 42) ---");
  const failedChild = spawnSync(process.execPath, ["-e", "process.exit(42)"]);
  assert.strictEqual(failedChild.status, 42);
  assert.strictEqual(resolveRunnerExitCode(failedChild), 42);
  console.log("[PASS] 7. Real child exiting with code 42 resolves to code 42.\n");

  console.log("--- 8. Real Spawn: Process Exiting With Zero (code 0) ---");
  const successChild = spawnSync(process.execPath, ["-e", "process.exit(0)"]);
  assert.strictEqual(successChild.status, 0);
  assert.strictEqual(resolveRunnerExitCode(successChild), 0);
  console.log("[PASS] 8. Real child exiting with code 0 resolves to code 0.\n");

  // ─────────────────────────────────────────────────────────────────
  // Port Conflict & Ephemeral Allocation Tests
  // ─────────────────────────────────────────────────────────────────
  console.log("--- 9. Dynamic Port Discovery on 127.0.0.1 ---");
  const port = await findAvailableLocalPort(54330, 20);
  assert.ok(typeof port === "number" && port >= 54330);
  console.log(`[PASS] 9. Successfully resolved available local port: ${port}.\n`);

  console.log("--- 10. Port Conflict Detection & Next-Port Allocation ---");
  // Bind an explicit dummy server to a port in range
  const conflictPort = 54380;
  const dummyServer = net.createServer();
  await new Promise((resolve) => dummyServer.listen(conflictPort, "127.0.0.1", resolve));

  try {
    const nextPort = await findAvailableLocalPort(conflictPort, 10);
    assert.strictEqual(nextPort > conflictPort, true, "Must skip occupied port and allocate higher port");
    assert.strictEqual(nextPort, conflictPort + 1, "Allocates immediately adjacent open port");
    console.log(`[PASS] 10. Port conflict on ${conflictPort} successfully detected; routed to ${nextPort}.\n`);
  } finally {
    await new Promise((resolve) => dummyServer.close(resolve));
  }

  console.log("--- 11. Fail-Closed on Exhausted Local Ports (Zero Remote Fallback) ---");
  // Simulate 0 attempts allowed
  let exhaustedThrew = false;
  try {
    await findAvailableLocalPort(54330, 0);
  } catch (err) {
    exhaustedThrew = true;
    assert.ok(err.message.includes("No available local port found"));
    assert.ok(err.message.includes("Refusing remote fallback"));
  }
  assert.strictEqual(exhaustedThrew, true, "Must fail closed if local ports exhausted");
  console.log("[PASS] 11. Fails closed with error on port exhaustion without falling back to remote DB.\n");

  console.log("==================================================================");
  console.log("TOTAL TESTS: 11 | ALL 11 PASSED (100%)");
  console.log("==================================================================");
}

runTests().catch((err) => {
  console.error("[FATAL] Runner lifecycle test failed:", err);
  process.exit(1);
});
