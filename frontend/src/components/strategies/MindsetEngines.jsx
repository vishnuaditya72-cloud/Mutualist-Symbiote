import { useState, useCallback } from "react";

/**
 * WOOP Goal Wizard Engine:
 * True 4-step Mental Contrasting stepper -> generates a clear If-Then Reflex Card!
 */
const WOOP_STEPS = [
  { key: "wish", letter: "W", title: "Wish", prompt: "What meaningful, realistic task do you want to finish?" },
  { key: "outcome", letter: "O", title: "Outcome", prompt: "What is the best calm feeling or result when it's done?" },
  { key: "obstacle", letter: "O", title: "Inner Obstacle", prompt: "What inside YOU pulls you away (doubt, phone, perfectionism)?" },
  { key: "plan", letter: "P", title: "If–Then Action", prompt: "What tiny physical action will you take the instant that obstacle appears?" },
];

export function WoopWizardEngine({ coreFocus, initialData, onSave }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [data, setData] = useState(() => ({
    wish: initialData?.wish || coreFocus,
    outcome: initialData?.outcome || "",
    obstacle: initialData?.obstacle || "",
    plan: initialData?.plan || "",
  }));
  const [doneCard, setDoneCard] = useState(Boolean(initialData?.plan && initialData?.obstacle));

  const current = WOOP_STEPS[stepIdx];

  const saveAndNext = useCallback(() => {
    if (onSave) onSave(data);
    if (stepIdx < WOOP_STEPS.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      setDoneCard(true);
    }
  }, [data, onSave, stepIdx]);

  return (
    <div className="engine-box">
      <div className="woop-dots">
        {WOOP_STEPS.map((s, idx) => (
          <button
            key={s.key}
            type="button"
            className={`woop-dot ${idx === stepIdx && !doneCard ? "active" : data[s.key] ? "filled" : ""}`}
            onClick={() => {
              setDoneCard(false);
              setStepIdx(idx);
            }}
          >
            {s.letter}
          </button>
        ))}
      </div>

      {!doneCard ? (
        <div className="woop-stage">
          <h3>{current.letter} — {current.title}</h3>
          <p className="muted small">{current.prompt}</p>
          <textarea
            rows={3}
            value={data[current.key]}
            onChange={(e) => setData((prev) => ({ ...prev, [current.key]: e.target.value }))}
            placeholder={`Write your ${current.title}...`}
          />
          <div className="stage-footer" style={{ marginTop: "0.5rem" }}>
            <button
              type="button"
              className="secondary-btn"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            >
              ← Prev
            </button>
            <button type="button" className="primary-btn" onClick={saveAndNext}>
              {stepIdx === WOOP_STEPS.length - 1 ? "Build If–Then Card ✨" : "Next →"}
            </button>
          </div>
        </div>
      ) : (
        <div className="woop-contract">
          <div className="step-eyebrow">Your If–Then Reflex Card</div>
          <p className="woop-formula">
            <strong>IF</strong> <em>{data.obstacle || "I feel stuck"}</em>,{" "}
            <strong>THEN</strong> I will <em>{data.plan || "do one 2-minute step"}</em>.
          </p>
          <p className="muted small">
            Wish: {data.wish} • Outcome: {data.outcome || "Calm relief & momentum"}
          </p>
          <button type="button" className="secondary-btn" onClick={() => setDoneCard(false)}>
            Edit WOOP Steps
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Energy-Based Batching Engine:
 * Live battery slider dynamically dims mismatched tasks and spotlights ONLY
 * tasks that match your real battery level right now!
 */
const TIERS = [
  { id: "low", label: "Low 🔋", desc: "Light admin, easy tidy-up" },
  { id: "steady", label: "Steady 🔋🔋", desc: "Structured execution, reviews" },
  { id: "peak", label: "Peak 🔋🔋🔋", desc: "Deep creative & hard thinking" },
];

export function EnergyBatchingEngine({ coreFocus, initialData, onSave }) {
  const [battery, setBattery] = useState(initialData?.battery || "steady");
  const [tasks, setTasks] = useState(() =>
    Array.isArray(initialData?.tasks) && initialData.tasks.length
      ? initialData.tasks
      : [
          { id: 1, text: coreFocus, tier: "steady" },
          { id: 2, text: "Sort notes or tidy workspace", tier: "low" },
          { id: 3, text: "Solve hardest creative problem", tier: "peak" },
        ]
  );
  const [draft, setDraft] = useState("");
  const [taskTier, setTaskTier] = useState("low");

  const persist = useCallback(
    (nextBat, nextTasks) => {
      setBattery(nextBat);
      setTasks(nextTasks);
      if (onSave) onSave({ battery: nextBat, tasks: nextTasks });
    },
    [onSave]
  );

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🔋 Live Battery Matcher</span>
        <span className="muted small">Only tasks matching your battery light up!</span>
      </div>

      <div className="chip-row" style={{ margin: "0.75rem 0" }}>
        {TIERS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${battery === t.id ? "active" : ""}`}
            onClick={() => persist(t.id, tasks)}
            title={t.desc}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        className="matrix-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist(battery, [...tasks, { id: Date.now(), text: draft.trim(), tier: taskTier }]);
          setDraft("");
        }}
      >
        <input
          type="text"
          placeholder="Add a task..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <select value={taskTier} onChange={(e) => setTaskTier(e.target.value)}>
          {TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <button type="submit" className="secondary-btn">Add</button>
      </form>

      <div className="ladder-list">
        {tasks.map((task) => {
          const match = task.tier === battery;
          return (
            <div key={task.id} className={`ladder-row ${match ? "energy-match" : "locked"}`}>
              <span className="badge subtle">{task.tier}</span>
              <span style={{ flex: 1 }}>
                <strong>{task.text}</strong>
              </span>
              {match && <span className="badge rec-badge">Best Match</span>}
              <button
                type="button"
                className="resolve-btn"
                onClick={() => persist(battery, tasks.filter((x) => x.id !== task.id))}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
