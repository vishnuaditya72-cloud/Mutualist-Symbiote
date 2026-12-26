const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const MAX_LOGS = 100;
const logBuffer = [];

// Expose recent logs for quick inspection in browser devtools
if (typeof window !== "undefined") {
  window.__ACTION_COACH_LOGS__ = logBuffer;
}

export function createRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `cli-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function sendClientLog(entry) {
  // Never recursively report failures from the log endpoint itself
  if (entry.step === "client_log_report") return;
  try {
    fetch(`${API_BASE}/logs/client`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Request-Id": entry.requestId || createRequestId(),
      },
      body: JSON.stringify(entry),
      keepalive: true,
    }).catch(() => {
      // Swallow network errors to avoid infinite error loops when backend is down
    });
  } catch {
    // Ignore sync errors
  }
}

function record(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    source: "frontend",
    step: meta.step || "ui",
    requestId: meta.requestId || undefined,
    message,
    meta: {
      ...meta,
      ...(meta.error instanceof Error
        ? {
            error: {
              name: meta.error.name,
              message: meta.error.message,
              stack: meta.error.stack,
            },
          }
        : {}),
    },
  };

  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOGS) {
    logBuffer.shift();
  }

  const prefix = `[ActionCoach][${entry.step}]${entry.requestId ? `[${entry.requestId}]` : ""}`;
  if (level === "error") {
    console.error(prefix, message, entry.meta);
    sendClientLog(entry);
  } else if (level === "warn") {
    console.warn(prefix, message, entry.meta);
    if (meta.reportToServer) {
      sendClientLog(entry);
    }
  } else if (level === "debug") {
    console.debug(prefix, message, entry.meta);
  } else {
    console.info(prefix, message, entry.meta);
  }

  return entry;
}

export const logger = {
  debug: (message, meta) => record("debug", message, meta),
  info: (message, meta) => record("info", message, meta),
  warn: (message, meta) => record("warn", message, meta),
  error: (message, meta) => record("error", message, meta),
  getLogs: () => [...logBuffer],
};

export function installGlobalErrorHandlers() {
  if (typeof window === "undefined") return;

  window.addEventListener("error", (event) => {
    logger.error("Uncaught window error", {
      step: "window_error",
      error: event.error || event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    logger.error("Unhandled promise rejection", {
      step: "unhandled_rejection",
      error: event.reason,
    });
  });
}

export { API_BASE };
