import { API_BASE, createRequestId, logger } from "./logger.js";

export async function apiFetch(path, options = {}, step = "api_call") {
  const requestId = createRequestId();
  const method = options.method || "GET";
  const start = performance.now();

  logger.info(`API request started: ${method} ${path}`, {
    step,
    requestId,
    method,
    path,
  });

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        "X-Request-Id": requestId,
      },
    });
  } catch (networkErr) {
    const durationMs = Math.round(performance.now() - start);
    logger.error(`API network failure: ${method} ${path}`, {
      step,
      requestId,
      method,
      path,
      durationMs,
      error: networkErr,
    });
    throw new Error(
      `Cannot reach backend server (${API_BASE}). Make sure it is running. [ref: ${requestId}]`
    );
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
    logger.warn(`API request failed: ${method} ${path}`, {
      step,
      requestId: serverRequestId,
      method,
      path,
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

  logger.info(`API request succeeded: ${method} ${path}`, {
    step,
    requestId: serverRequestId,
    method,
    path,
    statusCode: res.status,
    durationMs,
  });
  return data;
}
