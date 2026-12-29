import { API_BASE, createRequestId, logger } from "./logger.js";

function isLocalFrontend() {
  return (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "::1")
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiFetch(path, options = {}, step = "api_call") {
  const requestId = createRequestId();
  const method = String(options.method || "GET").toUpperCase();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const isSafeGet = method === "GET";
  const maxAttempts = isSafeGet && !isLocalFrontend() ? 2 : 1;
  const start = performance.now();

  logger.info(`API request started: ${method} ${normalizedPath}`, {
    step,
    requestId,
    method,
    path: normalizedPath,
  });

  let res;
  let lastNetworkErr = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      res = await fetch(`${API_BASE}${normalizedPath}`, {
        ...options,
        headers: {
          ...(options.headers || {}),
          "X-Request-Id": requestId,
        },
      });
      // Retry once on transient cold-start 502/503/504 for safe GET requests
      if (isSafeGet && attempt < maxAttempts && [502, 503, 504].includes(res.status)) {
        await sleep(2200);
        continue;
      }
      lastNetworkErr = null;
      break;
    } catch (networkErr) {
      if (networkErr?.name === "AbortError") throw networkErr;
      lastNetworkErr = networkErr;
      if (attempt < maxAttempts) {
        await sleep(2200);
        continue;
      }
    }
  }

  if (lastNetworkErr || !res) {
    const durationMs = Math.round(performance.now() - start);
    logger.error(`API network failure: ${method} ${normalizedPath}`, {
      step,
      requestId,
      method,
      path: normalizedPath,
      durationMs,
      error: lastNetworkErr,
    });
    const message = isLocalFrontend()
      ? `Cannot reach backend server (${API_BASE}). Make sure it is running. [ref: ${requestId}]`
      : `Our server is waking up (first load can take ~40s). Please try again in a moment. [ref: ${requestId}]`;
    throw new Error(message);
  }

  const serverRequestId = res.headers.get("X-Request-Id") || requestId;
  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response body
  }

  const durationMs = Math.round(performance.now() - start);
  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status}).`;
    logger.warn(`API request failed: ${method} ${normalizedPath}`, {
      step,
      requestId: serverRequestId,
      method,
      path: normalizedPath,
      statusCode: res.status,
      durationMs,
      serverError: message,
      reportToServer: res.status >= 500 || res.status === 429,
    });
    const err = new Error(`${message} [ref: ${serverRequestId}]`);
    err.status = res.status;
    err.outOfScope = Boolean(data?.outOfScope);
    err.examples = Array.isArray(data?.examples) ? data.examples : [];
    throw err;
  }

  logger.info(`API request succeeded: ${method} ${normalizedPath}`, {
    step,
    requestId: serverRequestId,
    method,
    path: normalizedPath,
    statusCode: res.status,
    durationMs,
  });
  return data;
}
