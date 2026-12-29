import { useState, useRef, useEffect } from "react";
import { SARVAM_LANGUAGES } from "../data/languages.js";

const MODES = [
  { id: "off", label: "Off", desc: "Silent" },
  { id: "v2t", label: "Voice → Text", desc: "Hands-free actions" },
  { id: "v2v", label: "Voice → Voice", desc: "Full spoken loop" },
];

export function VoiceControlButton({ voice }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!voice) return null;

  const isBusy =
    voice.phase === "listening" ||
    voice.phase === "processing" ||
    voice.phase === "speaking";

  const pillLabel =
    voice.phase === "listening"
      ? "Listening"
      : voice.phase === "processing"
        ? "Thinking"
        : voice.phase === "speaking"
          ? "Speaking"
          : voice.mode === "v2v"
            ? "V→V"
            : voice.mode === "v2t"
              ? "V→T"
              : "Voice";

  return (
    <div className="voice-anchor" ref={wrapRef}>
      <button
        type="button"
        className={`nav-btn voice-top-btn ${voice.isActive ? "voice-on" : ""} ${
          isBusy ? `phase-${voice.phase}` : ""
        }`}
        aria-expanded={open}
        aria-label="Global voice control"
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          className="voice-btn-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
          <path d="M12 18v3" />
        </svg>
        <span>{pillLabel}</span>
        {voice.isActive && <span className="voice-live-dot" aria-hidden="true" />}
      </button>

      {open && (
        <div className="voice-popover" role="dialog" aria-label="Global voice modes">
          <div className="voice-pop-head">
            <div>
              <strong>Voice Control</strong>
              <span className="voice-pop-sub">
                Works everywhere with your saved data
              </span>
            </div>
            {voice.isActive && (
              <button
                type="button"
                className="quiet-link small"
                onClick={() => voice.selectMode("off")}
              >
                Turn off
              </button>
            )}
          </div>

          <div className="voice-mode-tabs" role="radiogroup" aria-label="Voice mode">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={voice.mode === m.id}
                className={`voice-mode-btn ${voice.mode === m.id ? "active" : ""}`}
                onClick={() => voice.selectMode(m.id)}
              >
                <strong>{m.label}</strong>
                <span>{m.desc}</span>
              </button>
            ))}
          </div>

          <label className="voice-auto-row">
            <div>
              <strong>Autonomous mode</strong>
              <span>Auto-detects pauses and keeps listening</span>
            </div>
            <input
              type="checkbox"
              className="voice-switch"
              checked={voice.autonomous}
              onChange={(e) => voice.toggleAutonomous(e.target.checked)}
            />
          </label>

          <label className="popover-lang" style={{ marginTop: "0.2rem" }}>
            <span>Spoken Language</span>
            <select
              value={voice.inputLang}
              onChange={(e) => voice.setInputLang(e.target.value)}
            >
              <option value="unknown">Auto-detect (23 languages)</option>
              {SARVAM_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>
          </label>

          {voice.isActive && (
            <div className="voice-live-box">
              <div className="voice-meter-track" aria-hidden="true">
                <div
                  className={`voice-meter-fill ${voice.phase}`}
                  style={{
                    width:
                      voice.phase === "listening"
                        ? `${Math.max(8, Math.round(voice.level * 100))}%`
                        : voice.phase === "processing" || voice.phase === "speaking"
                          ? "100%"
                          : "0%",
                  }}
                />
              </div>

              {voice.statusMessage && (
                <p className="voice-status-text">{voice.statusMessage}</p>
              )}

              {voice.error && <p className="voice-error-text">{voice.error}</p>}

              <div className="voice-action-row">
                {voice.phase === "listening" ? (
                  <>
                    <button
                      type="button"
                      className="primary-btn voice-ctl-btn"
                      onClick={voice.stopAndSend}
                    >
                      Send now
                    </button>
                    <button
                      type="button"
                      className="secondary-btn voice-ctl-btn"
                      onClick={voice.stopAll}
                    >
                      Pause
                    </button>
                  </>
                ) : voice.phase === "speaking" || voice.phase === "processing" ? (
                  <button
                    type="button"
                    className="secondary-btn voice-ctl-btn"
                    onClick={voice.stopAll}
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-btn voice-ctl-btn"
                    onClick={voice.startListening}
                  >
                    Speak now
                  </button>
                )}
              </div>
            </div>
          )}

          {voice.history.length > 0 && (
            <div className="voice-log">
              <div className="row-between">
                <span className="voice-log-label">Recent</span>
                <button
                  type="button"
                  className="quiet-link small"
                  onClick={voice.clearHistory}
                >
                  Clear
                </button>
              </div>
              {voice.history.slice(-4).map((item) => (
                <div key={item.id} className={`voice-log-item ${item.role}`}>
                  <strong>{item.role === "user" ? "You" : "App"}:</strong> {item.text}
                </div>
              ))}
            </div>
          )}

          <p className="voice-tip">
            Try: “Start check-in I can’t focus”, “Save note finish slides”, “Read my
            notes”, “How is my progress?”, “Complete step”, or “Open Pomodoro”.
          </p>
        </div>
      )}
    </div>
  );
}
