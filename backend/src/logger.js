import fs from "node:fs";
import path from "node:path";
import cluster from "node:cluster";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.resolve(__dirname, "..", "logs");
const APP_LOG_FILE = path.join(LOG_DIR, "app.log");
const ERROR_LOG_FILE = path.join(LOG_DIR, "error.log");

const LEVEL_PRIORITY = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const configuredLevel = (process.env.LOG_LEVEL || "info").toLowerCase();
const MIN_LEVEL = LEVEL_PRIORITY[configuredLevel] ?? LEVEL_PRIORITY.info;
const USE_JSON_CONSOLE = (process.env.LOG_FORMAT || "pretty").toLowerCase() === "json";

// Ensure log directory exists (best-effort; never crash app if disk is read-only)
let fileLoggingEnabled = true;
try {
  fs.mkdirSync(LOG_DIR, { recursive: true });
} catch {
  fileLoggingEnabled = false;
}

function getWorkerId() {
  if (cluster.isPrimary) {
    return process.env.NODE_APP_INSTANCE !== undefined
      ? `pm2-${process.env.NODE_APP_INSTANCE}`
      : "primary";
  }
  return `worker-${cluster.worker?.id ?? "unknown"}`;
}

function serializeError(err) {
  if (!err) return undefined;
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      code: err.code,
      status: err.status,
      stack: err.stack,
    };
  }
  return { message: String(err) };
}

function sanitizeMeta(meta) {
  if (!meta || typeof meta !== "object") return undefined;
  const copy = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue;
    if (/api[_-]?key|password|secret|token|authorization/i.test(key)) {
      copy[key] = "[REDACTED]";
    } else {
      copy[key] = value;
    }
  }
  if (copy.err) {
    copy.error = serializeError(copy.err);
    delete copy.err;
  } else if (copy.error) {
    copy.error = serializeError(copy.error);
  }
  return copy;
}

function appendLine(filePath, line) {
  if (!fileLoggingEnabled) return;
  fs.appendFile(filePath, line + "\n", (err) => {
    if (err) {
      // Avoid recursive logger calls
      process.stderr.write(`[logger] Failed writing ${filePath}: ${err.message}\n`);
    }
  });
}

function formatPretty(entry) {
  const ctx = [];
  if (entry.scope) ctx.push(entry.scope);
  if (entry.requestId) ctx.push(`req=${entry.requestId}`);
  if (entry.step) ctx.push(`step=${entry.step}`);
  if (typeof entry.durationMs === "number") ctx.push(`${entry.durationMs}ms`);
  const suffix = ctx.length ? ` [${ctx.join(" | ")}]` : "";
  const base = `${entry.timestamp} ${entry.level.toUpperCase()} (${entry.workerId}:${entry.pid})${suffix} ${entry.message}`;
  if (entry.meta && Object.keys(entry.meta).length > 0) {
    return `${base} ${JSON.stringify(entry.meta)}`;
  }
  return base;
}

function writeLog(level, scope, baseContext, message, meta) {
  const priority = LEVEL_PRIORITY[level] ?? LEVEL_PRIORITY.info;
  if (priority < MIN_LEVEL) return;

  const cleanedMeta = sanitizeMeta(meta);
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    pid: process.pid,
    workerId: getWorkerId(),
    scope,
    ...(baseContext.requestId ? { requestId: baseContext.requestId } : {}),
    ...(cleanedMeta?.step ? { step: cleanedMeta.step } : baseContext.step ? { step: baseContext.step } : {}),
    ...(typeof cleanedMeta?.durationMs === "number" ? { durationMs: cleanedMeta.durationMs } : {}),
    message,
    ...(cleanedMeta ? { meta: cleanedMeta } : {}),
  };

  if (cleanedMeta) {
    delete cleanedMeta.step;
    delete cleanedMeta.durationMs;
  }

  const jsonLine = JSON.stringify(entry);
  const consoleLine = USE_JSON_CONSOLE ? jsonLine : formatPretty(entry);

  if (level === "error") {
    process.stderr.write(consoleLine + "\n");
    appendLine(ERROR_LOG_FILE, jsonLine);
  } else if (level === "warn") {
    process.stderr.write(consoleLine + "\n");
  } else {
    process.stdout.write(consoleLine + "\n");
  }
  appendLine(APP_LOG_FILE, jsonLine);
}

export function createLogger(scope = "app", baseContext = {}) {
  return {
    debug: (message, meta) => writeLog("debug", scope, baseContext, message, meta),
    info: (message, meta) => writeLog("info", scope, baseContext, message, meta),
    warn: (message, meta) => writeLog("warn", scope, baseContext, message, meta),
    error: (message, meta) => writeLog("error", scope, baseContext, message, meta),
    child: (extraContext = {}) =>
      createLogger(extraContext.scope || scope, {
        ...baseContext,
        ...extraContext,
      }),
  };
}

/**
 * Wraps an async step with start, success, and error tracing + elapsed time.
 */
export async function traceStep(log, step, fn, meta = {}) {
  const start = Date.now();
  log.info(`Step started: ${step}`, { step, ...meta });
  try {
    const result = await fn();
    log.info(`Step completed: ${step}`, { step, durationMs: Date.now() - start });
    return result;
  } catch (err) {
    log.error(`Step failed: ${step}`, {
      step,
      durationMs: Date.now() - start,
      err,
      ...meta,
    });
    throw err;
  }
}

export const logger = createLogger("app");
export { LOG_DIR };
