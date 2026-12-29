import { useState, useEffect, useCallback, useRef } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage.js";

const IDLE_TRIGGER_MS = 90_000; // 90s of inactivity before showing a gentle nudge

const STAY_SHARP_NUDGE = {
  id: "ring",
  label: "Stay Sharp",
  gif: "/gifs/fighter-ring.gif",
  alt: "Animated boxer in the ring with message Stay in the Ring, One Clean Step",
  title: "Stay in the ring",
  message: "You don't need a perfect round — breathe steady and throw one clean step right now.",
  cta: "Next step →",
};

export function FocusNudge({
  manualOpen = false,
  onManualClose,
}) {
  const [autoEnabled, setAutoEnabled] = useLocalStorage("ac_nudges_enabled_v1", true);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef(null);

  const scheduleIdleTimer = useCallback(() => {
    clearTimeout(timerRef.current);
    if (!autoEnabled) return;
    timerRef.current = setTimeout(() => {
      setVisible(true);
    }, IDLE_TRIGGER_MS);
  }, [autoEnabled]);

  useEffect(() => {
    if (manualOpen) {
      setVisible(true);
      clearTimeout(timerRef.current);
    }
  }, [manualOpen]);

  useEffect(() => {
    if (!autoEnabled || visible) {
      clearTimeout(timerRef.current);
      return undefined;
    }

    const onActivity = () => scheduleIdleTimer();
    const events = ["pointerdown", "keydown", "input", "scroll"];
    events.forEach((evt) => window.addEventListener(evt, onActivity, { passive: true }));
    scheduleIdleTimer();

    return () => {
      clearTimeout(timerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, onActivity));
    };
  }, [autoEnabled, visible, scheduleIdleTimer]);

  const handleClose = useCallback(() => {
    setVisible(false);
    if (onManualClose) onManualClose();
    scheduleIdleTimer();
  }, [onManualClose, scheduleIdleTimer]);

  if (!visible) return null;

  return (
    <aside className="nudge-card" role="status" aria-live="polite" aria-label="Stay Sharp focus nudge">
      <button
        type="button"
        className="nudge-close"
        onClick={handleClose}
        aria-label="Dismiss focus nudge"
      >
        ×
      </button>

      <div className="nudge-gif-frame">
        <img
          src={STAY_SHARP_NUDGE.gif}
          alt={STAY_SHARP_NUDGE.alt}
          className="nudge-gif"
        />
      </div>

      <div className="nudge-body">
        <strong className="nudge-title">{STAY_SHARP_NUDGE.title}</strong>
        <p className="nudge-msg">{STAY_SHARP_NUDGE.message}</p>

        <div className="nudge-actions">
          <button type="button" className="primary-btn nudge-cta" onClick={handleClose}>
            {STAY_SHARP_NUDGE.cta}
          </button>
        </div>

        <label className="nudge-toggle">
          <input
            type="checkbox"
            checked={autoEnabled}
            onChange={(e) => setAutoEnabled(e.target.checked)}
          />
          <span>Show gently when I pause for 90s</span>
        </label>
      </div>
    </aside>
  );
}
