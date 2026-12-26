import "dotenv/config";
import cluster from "node:cluster";
import os from "node:os";
import { createLogger } from "./logger.js";

const log = createLogger("cluster");

const cpuCount =
  typeof os.availableParallelism === "function"
    ? os.availableParallelism()
    : os.cpus().length;

const configuredWorkers = Number(process.env.CLUSTER_WORKERS);
const WORKER_COUNT =
  Number.isInteger(configuredWorkers) && configuredWorkers > 0
    ? configuredWorkers
    : Math.max(cpuCount, 1);

const MAX_CRASHES_PER_MINUTE = 10;
const crashTimestamps = [];
let shuttingDown = false;

if (cluster.isPrimary) {
  log.info("Starting cluster primary process", {
    cpuCount,
    workerCount: WORKER_COUNT,
    nodeVersion: process.version,
  });

  for (let i = 0; i < WORKER_COUNT; i += 1) {
    cluster.fork();
  }

  cluster.on("online", (worker) => {
    log.info("Cluster worker online", {
      workerId: worker.id,
      workerPid: worker.process.pid,
    });
  });

  cluster.on("exit", (worker, code, signal) => {
    if (shuttingDown) {
      log.info("Cluster worker stopped during shutdown", {
        workerId: worker.id,
        workerPid: worker.process.pid,
        code,
        signal,
      });
      return;
    }

    log.error("Cluster worker exited unexpectedly", {
      workerId: worker.id,
      workerPid: worker.process.pid,
      code,
      signal,
    });

    const now = Date.now();
    crashTimestamps.push(now);
    while (crashTimestamps.length > 0 && now - crashTimestamps[0] > 60_000) {
      crashTimestamps.shift();
    }

    if (crashTimestamps.length > MAX_CRASHES_PER_MINUTE) {
      log.error("Worker crash loop detected; stopping respawns", {
        crashesInLastMinute: crashTimestamps.length,
      });
      process.exitCode = 1;
      return;
    }

    log.warn("Respawning replacement cluster worker", {
      previousWorkerId: worker.id,
    });
    cluster.fork();
  });

  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.warn("Shutting down cluster", { signal });

    for (const id of Object.keys(cluster.workers || {})) {
      const worker = cluster.workers[id];
      if (worker) worker.kill("SIGTERM");
    }

    setTimeout(() => {
      log.warn("Force exiting primary after shutdown timeout");
      process.exit(0);
    }, 5000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
} else {
  // Worker process boots the Express API server
  await import("./server.js");
}
