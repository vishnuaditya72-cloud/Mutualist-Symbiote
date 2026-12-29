const DEFAULT_PROD_API = "https://mutualist-api.onrender.com/api";
const DEFAULT_DEV_API = "http://localhost:4000/api";

function isLocalHostname(hostname = "") {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname.endsWith(".local")
  );
}

function normalizeApiUrl(raw) {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  return cleaned.endsWith("/api") ? cleaned : `${cleaned}/api`;
}

function resolveApiBase() {
  const configured = normalizeApiUrl(import.meta.env.VITE_API_URL);
  const runningLocally =
    typeof window !== "undefined" && isLocalHostname(window.location.hostname);

  // Local dev server uses configured VITE_API_URL or local backend
  if (import.meta.env.DEV || runningLocally) {
    return configured || DEFAULT_DEV_API;
  }

  // Production safeguard: never allow localhost/127.0.0.1 API URLs on a live domain
  if (configured && !/\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:\d+)?(\/|$)/i.test(configured)) {
    return configured;
  }

  if (typeof console !== "undefined") {
    console.warn(
      configured
        ? `[Mutualist] Ignoring localhost VITE_API_URL (${configured}) in production; using ${DEFAULT_PROD_API}.`
        : `[Mutualist] VITE_API_URL was not set at build time; using ${DEFAULT_PROD_API}.`
    );
  }
  return DEFAULT_PROD_API;
}

const API_BASE = resolveApiBase();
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
