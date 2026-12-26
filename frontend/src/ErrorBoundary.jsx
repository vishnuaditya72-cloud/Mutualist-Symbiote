import { useState, useEffect, useCallback } from "react";
import { logger } from "./logger.js";

/**
 * Pure React Hooks Error Guard (no class components).
 * Captures uncaught runtime errors and unhandled promise rejections,
 * logs them once through the structured client logger, and displays
 * a calm recovery screen instead of leaving the app broken.
 *
 * Note: React 18 has no hook equivalent for componentDidCatch during JSX render,
 * so async/event/runtime failures are caught globally here.
 */
export function ErrorBoundary({ children }) {
  const [runtimeError, setRuntimeError] = useState(null);

  useEffect(() => {
    const handleWindowError = (event) => {
      const err = event.error || new Error(event.message || "Unexpected runtime error.");
      logger.error("Uncaught window error", {
        step: "window_error",
        error: err,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
      setRuntimeError(err.message || "An unexpected error occurred.");
    };

    const handleUnhandledRejection = (event) => {
      const reason = event.reason;
      const message =
        reason instanceof Error ? reason.message : String(reason || "Unhandled async error.");
      logger.error("Unhandled promise rejection", {
        step: "unhandled_rejection",
        error: reason instanceof Error ? reason : new Error(message),
      });
      setRuntimeError(message);
    };

    window.addEventListener("error", handleWindowError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleWindowError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  const handleDismiss = useCallback(() => {
    logger.info("User dismissed runtime error guard", { step: "error_guard_dismiss" });
    setRuntimeError(null);
  }, []);

  const handleReload = useCallback(() => {
    logger.info("User triggered recovery reload", { step: "error_guard_reload" });
    setRuntimeError(null);
    window.location.reload();
  }, []);

  if (runtimeError) {
    return (
      <div className="container">
        <div className="card safety-card" role="alert">
          <h2>Something went wrong</h2>
          <p>{runtimeError}</p>
          <p className="muted small">
            Take a breath — your error was logged safely for troubleshooting.
          </p>
          <div className="action-row wrap">
            <button type="button" className="secondary-btn" onClick={handleDismiss}>
              Try Continuing
            </button>
            <button type="button" className="primary-btn" onClick={handleReload}>
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
