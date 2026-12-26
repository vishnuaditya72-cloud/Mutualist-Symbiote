import { useState, useEffect, useCallback } from "react";
import { logger } from "../logger.js";

const PRESETS = [
  { id: "classic", label: "Classic 25 / 5", focus: 25, short: 5, long: 15 },
  { id: "sprint", label: "Quick 15 / 3", focus: 15, short: 3, long: 10 },
  { id: "deep", label: "Deep 50 / 10", focus: 50, short: 10, long: 20 },
  { id: "ultradian", label: "Flow 90 / 20", focus: 90, short: 20, long: 30 },
];

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
  } catch {
    // Audio playback is optional
  }
}

function getModeMinutes(preset, mode) {
  if (mode === "focus") return preset.focus;
  if (mode === "short_break") return preset.short;
  return preset.long;
}

export function PomodoroTimer({
  defaultLabel = "Focused Work",
  defaultPreset = "classic",
  frameworkId = "pomodoro",
  sessionId = null,
  onCompleteBlock,
}) {
  const resolvePreset = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];

  const [preset, setPreset] = useState(() => resolvePreset(defaultPreset));
  const [mode, setMode] = useState("focus"); // focus | short_break | long_break
  const [label, setLabel] = useState(defaultLabel);
  const [secondsLeft, setSecondsLeft] = useState(() => resolvePreset(defaultPreset).focus * 60);
  const [running, setRunning] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const [cyclesDone, setCyclesDone] = useState(0);

  const totalSeconds = getModeMinutes(preset, mode) * 60;

  // Sync label when task changes
  useEffect(() => {
    setLabel(defaultLabel);
  }, [defaultLabel]);

  // Sync preset when switching between Pomodoro and Flowtime frameworks
  useEffect(() => {
    const next = resolvePreset(defaultPreset);
    setPreset(next);
    setMode("focus");
    setRunning(false);
    setHasCompleted(false);
    setSecondsLeft(next.focus * 60);
  }, [defaultPreset]);

  // Pure tick effect — no side effects inside state updater (StrictMode safe!)
  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      setHasCompleted(true);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [running, secondsLeft]);

  // Completion side-effect runs cleanly once outside setState updater
  useEffect(() => {
    if (!hasCompleted) return;
    setHasCompleted(false);
    playGentleChime();
    const durationMinutes = getModeMinutes(preset, mode);
    logger.info("Pomodoro block completed", {
      step: "pomodoro_complete",
      mode,
      durationMinutes,
      label,
    });
    if (mode === "focus") {
      setCyclesDone((c) => c + 1);
    }
    if (onCompleteBlock) {
      onCompleteBlock({
        sessionId,
        framework: frameworkId,
        label: label || "Focus Sprint",
        mode,
        durationMinutes,
      });
    }
  }, [hasCompleted, mode, preset, label, sessionId, frameworkId, onCompleteBlock]);

  const selectPreset = useCallback(
    (nextPreset) => {
      setRunning(false);
      setHasCompleted(false);
      setPreset(nextPreset);
      setSecondsLeft(getModeMinutes(nextPreset, mode) * 60);
    },
    [mode]
  );

  const selectMode = useCallback(
    (nextMode) => {
      setRunning(false);
      setHasCompleted(false);
      setMode(nextMode);
      setSecondsLeft(getModeMinutes(preset, nextMode) * 60);
    },
    [preset]
  );

  const handleReset = useCallback(() => {
    setRunning(false);
    setHasCompleted(false);
    setSecondsLeft(totalSeconds);
  }, [totalSeconds]);

  const handleToggle = useCallback(() => {
    setHasCompleted(false);
    setSecondsLeft((prev) => (prev === 0 ? totalSeconds : prev));
    setRunning((prev) => {
      const next = !prev;
      logger.info(next ? "Pomodoro started" : "Pomodoro paused", {
        step: next ? "timer_start" : "timer_pause",
        mode,
        secondsLeft,
      });
      return next;
    });
  }, [mode, secondsLeft, totalSeconds]);

  const handleLogEarly = useCallback(() => {
    setRunning(false);
    setHasCompleted(false);
    const elapsedMinutes = Math.max(
      1,
      Math.round((totalSeconds - secondsLeft) / 60) || preset.focus
    );
    if (onCompleteBlock) {
      onCompleteBlock({
        sessionId,
        framework: frameworkId,
        label: label || "Focus Sprint",
        mode,
        durationMinutes: mode === "focus" ? elapsedMinutes : preset.short,
      });
    }
    if (mode === "focus") setCyclesDone((c) => c + 1);
    setSecondsLeft(totalSeconds);
  }, [frameworkId, label, mode, onCompleteBlock, preset.focus, preset.short, secondsLeft, sessionId, totalSeconds]);

  const mm = Math.floor(secondsLeft / 60);
  const ss = secondsLeft % 60;
  const pct = totalSeconds > 0 ? Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100) : 0;

  return (
    <div className="pomo-box">
      <div className="chip-row center">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`chip ${preset.id === p.id ? "active" : ""}`}
            onClick={() => selectPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mode-tabs">
        <button
          type="button"
          className={mode === "focus" ? "active" : ""}
          onClick={() => selectMode("focus")}
        >
          Focus ({preset.focus}m)
        </button>
        <button
          type="button"
          className={mode === "short_break" ? "active" : ""}
          onClick={() => selectMode("short_break")}
        >
          Short Break ({preset.short}m)
        </button>
        <button
          type="button"
          className={mode === "long_break" ? "active" : ""}
          onClick={() => selectMode("long_break")}
        >
          Long Break ({preset.long}m)
        </button>
      </div>

      <input
        type="text"
        className="pomo-label-input"
        placeholder="Single target for this sprint..."
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />

      <div className="timer-display">
        {mm}:{ss.toString().padStart(2, "0")}
      </div>

      <div className="progress-track" aria-label="Timer progress">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="action-row center wrap">
        <button type="button" className="primary-btn" onClick={handleToggle}>
          {running ? "Pause" : secondsLeft === 0 ? "Start Again" : "Start Sprint"}
        </button>
        <button type="button" className="secondary-btn" onClick={handleReset}>
          Reset
        </button>
        {mode === "focus" && (
          <button type="button" className="success-btn" onClick={handleLogEarly}>
            Mark Completed & Log
          </button>
        )}
      </div>

      <p className="muted center small" style={{ marginTop: "0.75rem" }}>
        Completed focus cycles this session: <strong>{cyclesDone}</strong>
      </p>
    </div>
  );
}
