import path from "path";
import os from "os";
import fs from "fs";
import net from "net";
import { spawnSync } from "child_process";
import EmbeddedPostgres from "../node_modules/embedded-postgres/dist/index.js";

export function resolveRunnerExitCode(childResult) {
  if (!childResult) return 1;
  if (childResult.error) {
    return 1;
  }
  if (childResult.signal) {
    return 1;
  }
  if (typeof childResult.status === "number") {
    return childResult.status === 0 ? 0 : childResult.status;
  }
  return 1;
}

export async function findAvailableLocalPort(startPort = 54330, maxAttempts = 50) {
  for (let offset = 0; offset < maxAttempts; offset++) {
    const candidate = startPort + offset;
    const isFree = await new Promise((resolve) => {
      const server = net.createServer();
      server.once("error", () => resolve(false));
      server.once("listening", () => {
        server.close(() => resolve(true));
      });
      server.listen(candidate, "127.0.0.1");
    });
    if (isFree) return candidate;
  }
  throw new Error(`[PORT ERROR] No available local port found on 127.0.0.1 between ${startPort} and ${startPort + maxAttempts - 1}. Refusing remote fallback.`);
}

async function cleanupCluster(pgInstance, dirPath) {
  if (pgInstance) {
    try {
      await pgInstance.stop();
      console.log("[CLEANUP] PostgreSQL instance stopped.");
    } catch (stopErr) {
      console.log("[CLEANUP] Stop notice:", stopErr.message);
    }
  }

  if (dirPath && fs.existsSync(dirPath)) {
    // Windows file lock delay and retry
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        if (fs.existsSync(dirPath)) {
          fs.rmSync(dirPath, { recursive: true, force: true });
          console.log("[CLEANUP] Temporary cluster directory purged.");
        }
        break;
      } catch (rmErr) {
        if (attempt === 5) {
          console.log("[CLEANUP] Temporary directory will be cleaned by OS:", rmErr.message);
        }
      }
    }
  }
}

async function main() {
  const port = await findAvailableLocalPort(54330);
  const tempDir = path.join(os.tmpdir(), `pg_local_arishu_${Date.now()}_${port}`);

  console.log("==================================================================");
  console.log("SPAWNING REAL LOCAL POSTGRESQL INSTANCE (PORT " + port + ")");
  console.log("==================================================================\n");

  const pg = new EmbeddedPostgres({
    databaseDir: tempDir,
    user: "postgres",
    password: "password",
    port,
    persistent: true,
    autoRehydrateSymlinks: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
  });

  let exitCode = 1;

  try {
    console.log("[SETUP] Initializing cluster at", tempDir);
    await pg.initialise();

    console.log("[SETUP] Starting PostgreSQL on 127.0.0.1:" + port + "...");
    await pg.start();
    console.log("[SETUP] PostgreSQL is live and accepting connections.\n");

    const testDbUrl = `postgres://postgres:password@127.0.0.1:${port}/postgres`;
    console.log(`[CONFIG] Configured TEST_DATABASE_URL=${testDbUrl}\n`);

    console.log("==================================================================");
    console.log("EXECUTING: node backend/scripts/test_atomic_refunds_real_postgres.js");
    console.log("==================================================================\n");

    const child = spawnSync("node", ["backend/scripts/test_atomic_refunds_real_postgres.js"], {
      stdio: "inherit",
      env: {
        ...process.env,
        TEST_DATABASE_URL: testDbUrl,
      },
    });

    exitCode = resolveRunnerExitCode(child);
    if (child.error) {
      console.error("\n[TEST RUNNER ERROR] Failed to spawn test process:", child.error);
    } else if (child.signal) {
      console.error(`\n[TEST RUNNER ERROR] Test process was terminated by signal: ${child.signal}`);
    } else {
      console.log("\n[TEST EXECUTION] Process completed with status code:", child.status);
    }
  } finally {
    console.log("\n==================================================================");
    console.log("SHUTTING DOWN LOCAL POSTGRESQL INSTANCE");
    console.log("==================================================================");
    await cleanupCluster(pg, tempDir);
  }

  process.exit(exitCode);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
  main().catch(async (err) => {
    console.error("[FATAL] Runner failed:", err);
    process.exit(1);
  });
}
