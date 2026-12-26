import { useState, useEffect, useCallback } from "react";

/* 1. Behavioral Activation (CBT): Mood Before -> Gentle Action -> Mood After */
export function BehavioralActivationEngine({ coreFocus, initialData, onSave, onLogBlock }) {
  const [moodBefore, setMoodBefore] = useState(initialData?.moodBefore ?? 4);
  const [moodAfter, setMoodAfter] = useState(initialData?.moodAfter ?? null);
  const [action, setAction] = useState(initialData?.action || `Spend 5 gentle minutes on "${coreFocus}"`);
  const [didIt, setDidIt] = useState(Boolean(initialData?.didIt));

  const persist = useCallback((patch) => {
    const next = { moodBefore, moodAfter, action, didIt, ...patch };
    if (onSave) onSave(next);
  }, [action, didIt, moodAfter, moodBefore, onSave]);

  const delta = moodAfter !== null ? moodAfter - moodBefore : null;

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge rec-badge">📈 Behavioral Activation (CBT)</span>
        <span className="muted small">Action creates motivation — not the other way around.</span>
      </div>

      <label className="planner-field">
        <span>1. Current mood right now: <strong>{moodBefore}/10</strong></span>
        <input
          type="range" min={1} max={10} value={moodBefore}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMoodBefore(v);
            persist({ moodBefore: v });
          }}
        />
      </label>

      <label className="planner-field">
        <span>2. Pick one gentle mastery or pleasure move:</span>
        <input
          type="text" value={action}
          onChange={(e) => {
            setAction(e.target.value);
            persist({ action: e.target.value });
          }}
        />
      </label>

      <button
        type="button"
        className={didIt ? "success-btn" : "primary-btn"}
        onClick={() => {
          setDidIt(true);
          if (moodAfter === null) setMoodAfter(Math.min(10, moodBefore + 1));
          persist({ didIt: true });
          if (!didIt && onLogBlock) {
            onLogBlock({ framework: "behavioral_activation", label: action, mode: "focus", durationMinutes: 5 });
          }
        }}
      >
        {didIt ? "Completed — Now Rate Mood After ✓" : "I Did This Gentle Action ✓"}
      </button>

      {didIt && (
        <div className="fork-panel win">
          <label className="planner-field">
            <span>3. Mood after acting: <strong>{moodAfter ?? moodBefore}/10</strong></span>
            <input
              type="range" min={1} max={10} value={moodAfter ?? moodBefore}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMoodAfter(v);
                persist({ moodAfter: v });
              }}
            />
          </label>
          {delta !== null && (
            <strong style={{ display: "block", marginTop: "0.4rem" }}>
              Mood shift: {delta >= 0 ? `+${delta}` : delta} {delta > 0 ? "— proof action lifts your state!" : "— still a real win for showing up."}
            </strong>
          )}
        </div>
      )}
    </div>
  );
}

/* 2. Opposite Action (DBT): Urge Flipper + 60s Courage Timer */
const URGE_PAIRS = [
  { id: "avoid", feeling: "Avoidance / Hiding", urge: "Close the tab and disappear", opposite: "Open the file gently and look at it for 60 calm seconds." },
  { id: "shame", feeling: "Shame / Guilt", urge: "Beat myself up & hide progress", opposite: "Sit tall, drop your shoulders, and share/save one honest messy line." },
  { id: "hopeless", feeling: "Discouragement", urge: "Give up completely today", opposite: "Shrink to one 1% move and finish it right now." },
  { id: "freeze", feeling: "Freeze / Panic", urge: "Scroll to numb the tension", opposite: "Put both feet flat, exhale slowly, and type 3 rough words." },
];

export function OppositeActionEngine({ coreFocus, initialData, onSave }) {
  const [selectedId, setSelectedId] = useState(initialData?.selectedId || "avoid");
  const [secLeft, setSecLeft] = useState(0);
  const [completed, setCompleted] = useState(Boolean(initialData?.completed));

  const pair = URGE_PAIRS.find((u) => u.id === selectedId) || URGE_PAIRS[0];

  useEffect(() => {
    if (secLeft <= 0) return undefined;
    const t = setInterval(() => {
      setSecLeft((s) => {
        if (s <= 1) {
          setCompleted(true);
          if (onSave) onSave({ selectedId, completed: true });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [secLeft, selectedId, onSave]);

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🔄 Opposite Action (DBT)</span>
        <span className="muted small">Do the calm physical opposite for 60 seconds.</span>
      </div>

      <div className="chip-row">
        {URGE_PAIRS.map((u) => (
          <button
            key={u.id} type="button"
            className={`chip ${selectedId === u.id ? "active" : ""}`}
            onClick={() => {
              setSelectedId(u.id);
              setCompleted(false);
              setSecLeft(0);
              if (onSave) onSave({ selectedId: u.id, completed: false });
            }}
          >
            {u.feeling}
          </button>
        ))}
      </div>

      <div className="problem-action-pair">
        <div className="pair-box problem">
          <span className="step-eyebrow">Old Pull</span>
          <p>{pair.urge}</p>
        </div>
        <div className="pair-box action">
          <span className="step-eyebrow">Brave Forward Move for "{coreFocus}"</span>
          <p><strong>{pair.opposite}</strong></p>
        </div>
      </div>

      <div className="action-row center wrap">
        {secLeft > 0 ? (
          <div className="spark-clock live">{secLeft}s</div>
        ) : (
          <button type="button" className="primary-btn" onClick={() => setSecLeft(60)}>
            {completed ? "Run Another 60s Opposite Move" : "Start 60-Second Opposite Move"}
          </button>
        )}
      </div>
      {completed && (
        <div className="fork-panel win"><strong>60 seconds done ✓</strong> Urges weaken when you act gently beside them.</div>
      )}
    </div>
  );
}

/* 3. Self-Compassion Break (Kristin Neff 3-Card Reframe) */
export function SelfCompassionEngine({ coreFocus, initialData, onSave }) {
  const [step, setStep] = useState(0);
  const [cards, setCards] = useState(() => ({
    mindful: initialData?.mindful || "",
    humanity: initialData?.humanity || "Millions of capable people struggle to start tough work — this doesn't make me broken.",
    kindness: initialData?.kindness || `May I take one calm, forgiving step on "${coreFocus}" today.`,
  }));

  const steps = [
    { key: "mindful", title: "1. Mindful Honesty", hint: "Name the pain without exaggerating or hiding it (e.g., 'I feel heavy and behind')." },
    { key: "humanity", title: "2. Common Humanity", hint: "Remind yourself struggling is part of being human — never a solitary flaw." },
    { key: "kindness", title: "3. Kind Ally Step", hint: "What would a steady, supportive friend tell you to do next?" },
  ];
  const current = steps[step];

  return (
    <div className="engine-box">
      <div className="woop-dots">
        {steps.map((s, i) => (
          <button key={s.key} type="button" className={`woop-dot ${i === step ? "active" : cards[s.key] ? "filled" : ""}`} onClick={() => setStep(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      <h3>{current.title}</h3>
      <p className="muted small">{current.hint}</p>
      <textarea
        rows={3}
        value={cards[current.key]}
        onChange={(e) => {
          const next = { ...cards, [current.key]: e.target.value };
          setCards(next);
          if (onSave) onSave(next);
        }}
      />
      <div className="stage-footer" style={{ marginTop: "0.25rem" }}>
        <button type="button" className="secondary-btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Prev</button>
        <button type="button" className="primary-btn" onClick={() => setStep((s) => (s + 1) % 3)}>
          {step < 2 ? "Next Card →" : "Review Card 1"}
        </button>
      </div>
    </div>
  );
}

/* 4. Control Circle (Stoic Dichotomy of Control) */
export function ControlCircleEngine({ coreFocus, initialData, onSave }) {
  const [items, setItems] = useState(() =>
    Array.isArray(initialData?.items) && initialData.items.length
      ? initialData.items
      : [
          { id: 1, text: `My next 5 minutes on "${coreFocus}"`, ring: "inner" },
          { id: 2, text: "How others react to my work", ring: "outer" },
        ]
  );
  const [draft, setDraft] = useState("");
  const [ring, setRing] = useState("inner");

  const persist = useCallback((next) => {
    setItems(next);
    if (onSave) onSave({ items: next });
  }, [onSave]);

  const innerCount = items.filter((i) => i.ring === "inner").length;
  const pct = items.length ? Math.round((innerCount / items.length) * 100) : 0;

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🎯 Stoic Control Circle</span>
        <span className="badge rec-badge">{pct}% Energy Focused Inside</span>
      </div>
      <form
        className="matrix-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist([...items, { id: Date.now(), text: draft.trim(), ring }]);
          setDraft("");
        }}
      >
        <input type="text" placeholder="Add a stressor or task..." value={draft} onChange={(e) => setDraft(e.target.value)} />
        <select value={ring} onChange={(e) => setRing(e.target.value)}>
          <option value="inner">🎯 In My Control</option>
          <option value="outer">🌫 Outside My Control</option>
        </select>
        <button type="submit" className="secondary-btn">Sort</button>
      </form>
      <div className="problem-action-pair">
        <div className="pair-box action">
          <span className="step-eyebrow">🎯 Inner Ring — Act Here</span>
          <ul className="matrix-list">
            {items.filter((i) => i.ring === "inner").map((i) => (
              <li key={i.id}>
                <span>{i.text}</span>
                <button type="button" className="resolve-btn" onClick={() => persist(items.map((x) => (x.id === i.id ? { ...x, ring: "outer" } : x)))}>Release →</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="pair-box" style={{ opacity: 0.72 }}>
          <span className="step-eyebrow">🌫 Outer Ring — Let Go Today</span>
          <ul className="matrix-list">
            {items.filter((i) => i.ring === "outer").map((i) => (
              <li key={i.id}>
                <span>{i.text}</span>
                <button type="button" className="resolve-btn" onClick={() => persist(items.filter((x) => x.id !== i.id))}>×</button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* 5. 5-4-3-2-1 Sensory Grounding */
const SENSES = [
  { key: "see", count: 5, label: "5 things you can SEE right now" },
  { key: "feel", count: 4, label: "4 things you can physically FEEL" },
  { key: "hear", count: 3, label: "3 sounds you can HEAR" },
  { key: "smell", count: 2, label: "2 scents you can SMELL" },
  { key: "taste", count: 1, label: "1 thing you can TASTE (or 1 slow sip of water)" },
];

export function Grounding54321Engine({ initialData, onSave }) {
  const [checked, setChecked] = useState(() => initialData?.checked || {});
  const doneCount = SENSES.filter((s) => checked[s.key]).length;
  const pct = Math.round((doneCount / SENSES.length) * 100);

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🌿 5-4-3-2-1 Nervous System Reset</span>
        <strong>{pct === 100 ? "GROUNDED ✓" : `${doneCount}/5 senses calm`}</strong>
      </div>
      <div className="progress-track wide-track">
        <div className="progress-fill" style={{ width: `${pct}%`, background: "linear-gradient(90deg,#10b981,#0ea5e9)" }} />
      </div>
      <div className="ladder-list">
        {SENSES.map((s) => (
          <label key={s.key} className={`ladder-row ${checked[s.key] ? "done" : "unlocked"}`} style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={Boolean(checked[s.key])}
              onChange={(e) => {
                const next = { ...checked, [s.key]: e.target.checked };
                setChecked(next);
                if (onSave) onSave({ checked: next });
              }}
            />
            <span className="grade-pill grade-D">{s.count}</span>
            <span><strong>{s.label}</strong></span>
          </label>
        ))}
      </div>
    </div>
  );
}

/* 6. Non-Zero Day (1% Floor Builder) */
export function NonZeroDayEngine({ coreFocus, initialData, onSave, onLogBlock }) {
  const [floor, setFloor] = useState(initialData?.floor || `Open the file for "${coreFocus}" and write 1 tiny line`);
  const [stamped, setStamped] = useState(Boolean(initialData?.stamped));

  return (
    <div className="engine-box center">
      <span className="badge rec-badge">🧱 Non-Zero Day Rule (1% Floor)</span>
      <p className="muted small">On brutal days, your ONLY mission is preventing a zero.</p>
      <input
        type="text"
        value={floor}
        onChange={(e) => {
          setFloor(e.target.value);
          if (onSave) onSave({ floor: e.target.value, stamped });
        }}
      />
      <div className={`nonzero-stamp ${stamped ? "active" : ""}`}>
        {stamped ? "NO ZERO TODAY ✓" : "READY FOR 1%"}
      </div>
      <button
        type="button"
        className={stamped ? "success-btn" : "primary-btn"}
        onClick={() => {
          if (!stamped) {
            setStamped(true);
            if (onSave) onSave({ floor, stamped: true });
            if (onLogBlock) onLogBlock({ framework: "non_zero_day", label: floor, mode: "focus", durationMinutes: 2 });
          }
        }}
      >
        {stamped ? "Stamped & Logged to Evidence ✓" : "Complete 1% & Stamp Today"}
      </button>
    </div>
  );
}

/* 7. Cognitive Defusion (ACT 3-Lens Unsticker) */
export function CognitiveDefusionEngine({ initialData, onSave }) {
  const [thought, setThought] = useState(initialData?.thought || "I'm too far behind to catch up");
  const [lens, setLens] = useState(initialData?.lens ?? 0);
  const [intensity, setIntensity] = useState(initialData?.intensity ?? 8);

  const rendered =
    lens === 0
      ? `"${thought}"`
      : lens === 1
        ? `"I am having the thought that ${thought}."`
        : `"I notice my mind is telling an old story that ${thought}."`;

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🫧 Cognitive Defusion (ACT)</span>
        <span className="badge subtle">Power: {intensity}/10</span>
      </div>
      <input
        type="text" value={thought} placeholder="Type the sticky harsh thought..."
        onChange={(e) => {
          setThought(e.target.value);
          if (onSave) onSave({ thought: e.target.value, lens, intensity });
        }}
      />
      <div className="chip-row">
        {["Raw Thought", "Lens 2: Add Distance", "Lens 3: Mind's Story"].map((lbl, idx) => (
          <button
            key={lbl} type="button"
            className={`chip ${lens === idx ? "active" : ""}`}
            onClick={() => {
              setLens(idx);
              const nextInt = Math.max(1, intensity - (idx > lens ? 2 : 0));
              setIntensity(nextInt);
              if (onSave) onSave({ thought, lens: idx, intensity: nextInt });
            }}
          >
            {lbl}
          </button>
        ))}
      </div>
      <div className="woop-contract">
        <p className="woop-formula" style={{ fontSize: `${Math.max(0.88, 1.25 - lens * 0.16)}rem`, opacity: Math.max(0.55, 1 - lens * 0.2) }}>
          {rendered}
        </p>
      </div>
      <label className="planner-field">
        <span>How heavy does it feel now? <strong>{intensity}/10</strong></span>
        <input type="range" min={1} max={10} value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} />
      </label>
    </div>
  );
}

/* 8. Fear-Setting Map (Define / Prevent / Repair / Cost of Inaction) */
export function FearSettingEngine({ coreFocus, initialData, onSave }) {
  const [data, setData] = useState(() => ({
    worst: initialData?.worst || "",
    prevent: initialData?.prevent || "",
    repair: initialData?.repair || "",
    costOfWaiting: initialData?.costOfWaiting || "",
  }));
  const update = (k, v) => {
    const next = { ...data, [k]: v };
    setData(next);
    if (onSave) onSave(next);
  };
  return (
    <div className="engine-box">
      <span className="badge">🛡 Fear-Setting Reality Map — "{coreFocus}"</span>
      <div className="tier-grid">
        <label className="planner-field"><span>1. Worst Case (Be Specific)</span><textarea rows={2} value={data.worst} onChange={(e) => update("worst", e.target.value)} placeholder="What could realistically happen?" /></label>
        <label className="planner-field"><span>2. Prevent It</span><textarea rows={2} value={data.prevent} onChange={(e) => update("prevent", e.target.value)} placeholder="One step to reduce risk" /></label>
        <label className="planner-field"><span>3. Repair If It Happens</span><textarea rows={2} value={data.repair} onChange={(e) => update("repair", e.target.value)} placeholder="How would you bounce back?" /></label>
      </div>
      <label className="planner-field"><span>4. Cost of Doing Nothing (6 months from now)</span><input type="text" value={data.costOfWaiting} onChange={(e) => update("costOfWaiting", e.target.value)} placeholder="What does avoiding this actually cost you?" /></label>
    </div>
  );
}

/* 9. Values Compass (ACT) */
const VALUES = ["Growth", "Peace", "Kindness", "Craft", "Health", "Family", "Integrity", "Freedom", "Curiosity", "Courage"];
export function ValuesCompassEngine({ coreFocus, initialData, onSave }) {
  const [picked, setPicked] = useState(() => initialData?.picked || []);
  const [step, setStep] = useState(initialData?.step || "");

  const toggleVal = (v) => {
    let next;
    if (picked.includes(v)) next = picked.filter((x) => x !== v);
    else if (picked.length < 2) next = [...picked, v];
    else next = [picked[1], v];
    setPicked(next);
    if (onSave) onSave({ picked: next, step });
  };

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🧭 Values Compass (Pick 2)</span>
        <span className="muted small">Selected: {picked.join(" + ") || "None yet"}</span>
      </div>
      <div className="chip-row">
        {VALUES.map((v) => (
          <button key={v} type="button" className={`chip ${picked.includes(v) ? "active" : ""}`} onClick={() => toggleVal(v)}>{v}</button>
        ))}
      </div>
      {picked.length > 0 && (
        <div className="woop-contract">
          <p className="muted small" style={{ margin: "0 0 0.4rem" }}>
            How does one 10-minute move on <strong>"{coreFocus}"</strong> honor <strong>{picked.join(" & ")}</strong>?
          </p>
          <input type="text" value={step} placeholder="One tiny values-aligned action..." onChange={(e) => { setStep(e.target.value); if (onSave) onSave({ picked, step: e.target.value }); }} />
        </div>
      )}
    </div>
  );
}

/* 10. Worry Time Vault (CBT Postponement) */
export function WorryTimeVaultEngine({ initialData, onSave }) {
  const [reviewTime, setReviewTime] = useState(initialData?.reviewTime || "18:00");
  const [vault, setVault] = useState(() => initialData?.vault || []);
  const [sealed, setSealed] = useState(Boolean(initialData?.sealed));
  const [draft, setDraft] = useState("");

  const persist = (nextVault, nextTime, nextSealed) => {
    setVault(nextVault); setReviewTime(nextTime); setSealed(nextSealed);
    if (onSave) onSave({ vault: nextVault, reviewTime: nextTime, sealed: nextSealed });
  };

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🔐 Worry Time Vault</span>
        <label className="pin-toggle small">
          Appointment:
          <input type="time" value={reviewTime} onChange={(e) => persist(vault, e.target.value, sealed)} style={{ width: "auto", padding: "0.25rem 0.4rem" }} />
        </label>
      </div>
      <form
        className="matrix-form" style={{ gridTemplateColumns: "1fr auto" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist([...vault, { id: Date.now(), text: draft.trim() }], reviewTime, false);
          setDraft("");
        }}
      >
        <input type="text" placeholder="Drop a looping worry into the vault..." value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="secondary-btn">Add to Vault</button>
      </form>
      <div className="action-row wrap">
        <button type="button" className={sealed ? "success-btn" : "primary-btn"} disabled={vault.length === 0} onClick={() => persist(vault, reviewTime, !sealed)}>
          {sealed ? `🔒 Sealed Until ${reviewTime} (${vault.length} worries)` : `Seal ${vault.length} Worries Until ${reviewTime}`}
        </button>
      </div>
      {!sealed && vault.length > 0 && (
        <ul className="matrix-list">
          {vault.map((w) => (
            <li key={w.id}>
              <span>{w.text}</span>
              <button type="button" className="resolve-btn" onClick={() => persist(vault.filter((x) => x.id !== w.id), reviewTime, sealed)}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
