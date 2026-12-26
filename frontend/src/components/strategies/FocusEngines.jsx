import { useState, useEffect, useCallback, useRef } from "react";

/**
 * 2-Minute Rule Engine:
 * Oversized 120-second physical trigger timer + Momentum Decision Fork
 * ("Stop — win counted!" OR "Keep riding momentum (+5m)!")
 */
export function TwoMinuteSparkEngine({ coreFocus, initialData, onSave, onLogBlock }) {
  const [trigger, setTrigger] = useState(
    initialData?.trigger || `Open what I need and touch the very first line of "${coreFocus}"`
  );
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("ready"); // ready | running | fork | bonus | done

  useEffect(() => {
    if (!running) return undefined;
    if (secondsLeft <= 0) {
      setRunning(false);
      setPhase((p) => (p === "bonus" ? "done" : "fork"));
      return undefined;
    }
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [running, secondsLeft]);

  const startSpark = useCallback(() => {
    if (onSave) onSave({ trigger });
    setSecondsLeft(120);
    setPhase("running");
    setRunning(true);
  }, [onSave, trigger]);

  const startBonus = useCallback(() => {
    setSecondsLeft(300);
    setPhase("bonus");
    setRunning(true);
  }, []);

  const claimWin = useCallback(() => {
    setRunning(false);
    setPhase("done");
    if (onLogBlock) {
      onLogBlock({
        framework: "two_minute_rule",
        label: trigger,
        mode: "focus",
        durationMinutes: phase === "bonus" ? 7 : 2,
      });
    }
  }, [onLogBlock, phase, trigger]);

  const mm = Math.floor(secondsLeft / 60);
  const ss = secondsLeft % 60;

  return (
    <div className="engine-box spark-engine">
      <div className="engine-header">
        <span className="badge">2-Minute Spark Rule</span>
        <span className="muted small">You are allowed to stop after 2:00 — zero guilt.</span>
      </div>

      <label className="planner-field">
        <span>Your exact 2-minute physical trigger:</span>
        <input
          type="text"
          value={trigger}
          disabled={running}
          onChange={(e) => setTrigger(e.target.value)}
        />
      </label>

      <div className={`spark-clock ${running ? "live" : ""}`}>
        {mm}:{ss.toString().padStart(2, "0")}
      </div>

      {phase === "ready" && (
        <div className="action-row center">
          <button type="button" className="primary-btn" onClick={startSpark}>
            ⚡ Ignite 2-Minute Spark
          </button>
        </div>
      )}

      {(phase === "running" || phase === "bonus") && (
        <div className="action-row center wrap">
          <button type="button" className="secondary-btn" onClick={() => setRunning((r) => !r)}>
            {running ? "Pause" : "Resume"}
          </button>
          <button type="button" className="success-btn" onClick={claimWin}>
            Done Early — Log Win ✓
          </button>
        </div>
      )}

      {phase === "fork" && (
        <div className="fork-panel">
          <h3>⚡ 2 minutes done! You broke the freeze. Choose honestly:</h3>
          <div className="action-row center wrap">
            <button type="button" className="success-btn" onClick={claimWin}>
              Stop Here — Win Counted!
            </button>
            <button type="button" className="primary-btn" onClick={startBonus}>
              Momentum Is On — Ride +5 Min →
            </button>
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="fork-panel win">
          <strong>Spark complete & logged!</strong> Showing up is the hardest part.
        </div>
      )}
    </div>
  );
}

/**
 * Eat the Frog Engine:
 * Boss-battle HP bar! Slice the dreaded task into 3 concrete Bites (40 / 35 / 25 HP).
 */
export function EatTheFrogEngine({ coreFocus, initialData, onSave, onLogBlock }) {
  const defaultBites = [
    { id: 1, label: `First ugly bite on "${coreFocus}" (start the hardest part)`, hp: 40, done: false },
    { id: 2, label: "Push through the core middle section", hp: 35, done: false },
    { id: 3, label: "Finish & verify the minimum deliverable", hp: 25, done: false },
  ];

  const [frogName, setFrogName] = useState(initialData?.frogName || coreFocus);
  const [bites, setBites] = useState(() =>
    Array.isArray(initialData?.bites) && initialData.bites.length ? initialData.bites : defaultBites
  );

  const hpLeft = bites.reduce((sum, b) => sum + (b.done ? 0 : b.hp), 0);

  const persist = useCallback(
    (nextName, nextBites) => {
      setFrogName(nextName);
      setBites(nextBites);
      if (onSave) onSave({ frogName: nextName, bites: nextBites });
    },
    [onSave]
  );

  const toggleBite = useCallback(
    (id) => {
      const next = bites.map((b) => (b.id === id ? { ...b, done: !b.done } : b));
      persist(frogName, next);
      const nextHp = next.reduce((s, b) => s + (b.done ? 0 : b.hp), 0);
      if (nextHp === 0 && onLogBlock) {
        onLogBlock({
          framework: "eat_the_frog",
          label: `Defeated Frog: ${frogName}`,
          mode: "focus",
          durationMinutes: 25,
        });
      }
    },
    [bites, frogName, onLogBlock, persist]
  );

  return (
    <div className="engine-box frog-engine">
      <div className="row-between wrap">
        <span className="badge rec-badge">🐸 Boss Battle: Eat the Frog</span>
        <strong>{hpLeft === 0 ? "FROG DEFEATED! 🏆" : `${hpLeft}% HP Remaining`}</strong>
      </div>

      <label className="planner-field">
        <span>Name your Frog (the single task you avoid most):</span>
        <input
          type="text"
          value={frogName}
          onChange={(e) => persist(e.target.value, bites)}
        />
      </label>

      <div className="boss-hp-track" aria-label="Frog HP">
        <div
          className="boss-hp-fill"
          style={{ width: `${hpLeft}%` }}
        />
      </div>

      <div className="bite-list">
        {bites.map((b) => (
          <div key={b.id} className={`bite-row ${b.done ? "slashed" : ""}`}>
            <input
              type="text"
              value={b.label}
              onChange={(e) =>
                persist(
                  frogName,
                  bites.map((item) => (item.id === b.id ? { ...item, label: e.target.value } : item))
                )
              }
            />
            <span className="badge subtle">-{b.hp} HP</span>
            <button
              type="button"
              className={b.done ? "secondary-btn" : "primary-btn"}
              onClick={() => toggleBite(b.id)}
            >
              {b.done ? "Undo" : "Take Bite ⚔"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Flowtime (90-Min Wave) Engine:
 * Opposite of Pomodoro — counts UP with zero alarm interruption!
 * Automatically computes a proportional recovery break (~25% of flow length).
 */
export function FlowtimeWaveEngine({ coreFocus, initialData, onSave, onLogBlock }) {
  const [phase, setPhase] = useState("idle"); // idle | flowing | break
  const [elapsedSec, setElapsedSec] = useState(0);
  const [breakSecLeft, setBreakSecLeft] = useState(0);
  const [waves, setWaves] = useState(() => initialData?.waves || []);

  useEffect(() => {
    if (phase === "idle") return undefined;
    const t = setInterval(() => {
      if (phase === "flowing") {
        setElapsedSec((s) => s + 1);
      } else if (phase === "break") {
        setBreakSecLeft((s) => {
          if (s <= 1) {
            setPhase("idle");
            return 0;
          }
          return s - 1;
        });
      }
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  const finishWave = useCallback(() => {
    const flowMins = Math.max(1, Math.round(elapsedSec / 60));
    const earnedBreakMins = Math.min(25, Math.max(5, Math.round(flowMins / 4)));
    const nextWaves = [
      { id: Date.now(), flowMins, breakMins: earnedBreakMins, focus: coreFocus },
      ...waves,
    ].slice(0, 6);
    setWaves(nextWaves);
    if (onSave) onSave({ waves: nextWaves });
    if (onLogBlock) {
      onLogBlock({
        framework: "flowtime",
        label: `Flow Wave: ${coreFocus}`,
        mode: "focus",
        durationMinutes: flowMins,
      });
    }
    setBreakSecLeft(earnedBreakMins * 60);
    setElapsedSec(0);
    setPhase("break");
  }, [coreFocus, elapsedSec, onLogBlock, onSave, waves]);

  const fmt = (sec) =>
    `${Math.floor(sec / 60).toString().padStart(2, "0")}:${(sec % 60).toString().padStart(2, "0")}`;

  const projectedBreak = Math.min(25, Math.max(5, Math.round(Math.max(1, elapsedSec / 60) / 4)));

  return (
    <div className="engine-box flow-engine">
      <div className="row-between wrap">
        <span className="badge">🌊 Flowtime Count-UP Wave</span>
        <span className="muted small">
          {phase === "flowing"
            ? `Earned break so far: ~${projectedBreak}m`
            : "Stop naturally — break scales to your wave."}
        </span>
      </div>

      <div className="spark-clock">
        {phase === "break" ? fmt(breakSecLeft) : fmt(elapsedSec)}
      </div>
      <p className="muted center small" style={{ margin: 0 }}>
        {phase === "idle" && `Target wave: "${coreFocus}"`}
        {phase === "flowing" && "Riding the wave — no alarm will interrupt you."}
        {phase === "break" && "Proportional recovery break — step away from the screen."}
      </p>

      <div className="action-row center wrap" style={{ marginTop: "0.75rem" }}>
        {phase === "idle" && (
          <button type="button" className="primary-btn" onClick={() => setPhase("flowing")}>
            🌊 Enter Flow Wave
          </button>
        )}
        {phase === "flowing" && (
          <button type="button" className="success-btn" onClick={finishWave}>
            Wave Complete → Take {projectedBreak}m Break
          </button>
        )}
        {phase === "break" && (
          <button type="button" className="secondary-btn" onClick={() => setPhase("idle")}>
            End Break Early
          </button>
        )}
      </div>

      {waves.length > 0 && (
        <div className="chip-row center" style={{ marginTop: "0.75rem" }}>
          {waves.map((w) => (
            <span key={w.id} className="badge subtle">
              {w.flowMins}m flow → {w.breakMins}m rest
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 5-Second Launch Engine:
 * Physical launch move picker + 5-4-3-2-1 rocket countdown + automatic 8m motion sprint!
 */
export function FiveSecondLaunchEngine({ coreFocus, initialData, onSave }) {
  const moves = [
    "Stand up, sit back down, and open the exact file",
    "Put phone in another room and click Start",
    "Write the first ugly headline right now",
  ];
  const [move, setMove] = useState(initialData?.move || moves[0]);
  const [count, setCount] = useState(null);
  const [motionSec, setMotionSec] = useState(0);
  const [launches, setLaunches] = useState(initialData?.launches || 0);

  useEffect(() => {
    if (count === null || count <= 0) return undefined;
    const t = setTimeout(() => {
      if (count === 1) {
        setCount(0);
        setMotionSec(8 * 60);
        const nextL = launches + 1;
        setLaunches(nextL);
        if (onSave) onSave({ move, launches: nextL });
      } else {
        setCount(count - 1);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [count, launches, move, onSave]);

  useEffect(() => {
    if (motionSec <= 0) return undefined;
    const t = setInterval(() => setMotionSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [motionSec]);

  return (
    <div className="engine-box center">
      <div className="badge-group center" style={{ justifyContent: "center" }}>
        <span className="badge">🚀 5-Second Launch Rule</span>
        <span className="badge subtle">Launches: {launches}</span>
      </div>

      <div className="chip-row center" style={{ marginTop: "0.75rem" }}>
        {moves.map((m) => (
          <button
            key={m}
            type="button"
            className={`chip ${move === m ? "active" : ""}`}
            onClick={() => setMove(m)}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="countdown-big">
        {count === 0
          ? motionSec > 0
            ? `GO! ${Math.floor(motionSec / 60)}:${(motionSec % 60).toString().padStart(2, "0")}`
            : "DONE!"
          : count === null
            ? "5-4-3-2-1"
            : count}
      </div>

      <p className="muted small">
        On <strong>1</strong>: {move} — for <strong>{coreFocus}</strong>
      </p>

      <div className="action-row center">
        <button
          type="button"
          className="primary-btn"
          onClick={() => setCount(5)}
          disabled={count !== null && count > 0}
        >
          {count === 0 ? "Launch Another Round" : "Ignite 5-4-3-2-1 Countdown"}
        </button>
      </div>
    </div>
  );
}

/**
 * Ugly First Draft Engine:
 * Real perfectionism-breaker with Backspace-Lock mode + 100-word messy target bar!
 */
export function UglyFirstDraftEngine({ coreFocus, initialData, onSave }) {
  const [text, setText] = useState(initialData?.draftText || "");
  const [lockBackspace, setLockBackspace] = useState(true);
  const [blockedCount, setBlockedCount] = useState(0);
  const [wordGoal, setWordGoal] = useState(initialData?.wordGoal || 80);
  const [saved, setSaved] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const pct = Math.min(100, Math.round((words / Math.max(1, wordGoal)) * 100));

  const handleKeyDown = useCallback(
    (e) => {
      if (lockBackspace && (e.key === "Backspace" || e.key === "Delete")) {
        e.preventDefault();
        setBlockedCount((c) => c + 1);
      }
    },
    [lockBackspace]
  );

  const handleSave = useCallback(() => {
    if (onSave) onSave({ draftText: text, wordGoal });
    setSaved(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSaved(false), 2000);
  }, [onSave, text, wordGoal]);

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">✎ Ugly Draft — Zero Editing Zone</span>
        <div className="action-row wrap">
          <label className="pin-toggle small">
            <input
              type="checkbox"
              checked={lockBackspace}
              onChange={(e) => setLockBackspace(e.target.checked)}
            />
            🔒 Lock Backspace ({blockedCount} blocked)
          </label>
          <select
            style={{ width: "auto" }}
            value={wordGoal}
            onChange={(e) => setWordGoal(Number(e.target.value))}
          >
            <option value={50}>Goal: 50 words</option>
            <option value={80}>Goal: 80 words</option>
            <option value={150}>Goal: 150 words</option>
          </select>
        </div>
      </div>

      <div className="progress-track wide-track" style={{ margin: "0.75rem 0 0.4rem" }}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="row-between small muted" style={{ marginBottom: "0.5rem" }}>
        <span>{words} / {wordGoal} messy words</span>
        <span>{pct >= 100 ? "DRAFT EXISTS — YOU BEAT PERFECTIONISM! 🎉" : "Keep pouring forward!"}</span>
      </div>

      <textarea
        rows={6}
        placeholder={`[UGLY DRAFT v0.1] Start writing about "${coreFocus}" — typos welcome!`}
        value={text}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          setSaved(false);
          setText(e.target.value);
        }}
      />

      <div className="action-row wrap">
        <button type="button" className="primary-btn" onClick={handleSave}>
          Save Ugly Draft v0.1
        </button>
        {saved && <span className="saved-text">Saved ✓</span>}
      </div>
    </div>
  );
}
