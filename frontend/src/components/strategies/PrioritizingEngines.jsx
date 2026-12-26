import { useState, useCallback } from "react";

/**
 * MoSCoW Scope-Cutter Engine:
 * Move chips between Must / Should / Could / Won't and watch your "Scope Cut %" rise!
 */
const MOSCOW_COLS = [
  { key: "must", label: "MUST", cls: "q-do", short: "M" },
  { key: "should", label: "SHOULD", cls: "q-schedule", short: "S" },
  { key: "could", label: "COULD", cls: "q-delegate", short: "C" },
  { key: "wont", label: "WON'T", cls: "q-drop", short: "W" },
];

export function MoscowTriageEngine({ coreFocus, initialData, onSave }) {
  const [items, setItems] = useState(() =>
    Array.isArray(initialData?.items) && initialData.items.length
      ? initialData.items
      : [{ id: 1, text: coreFocus, col: "must" }]
  );
  const [draft, setDraft] = useState("");

  const persist = useCallback(
    (next) => {
      setItems(next);
      if (onSave) onSave({ items: next });
    },
    [onSave]
  );

  const cutPct = items.length
    ? Math.round((items.filter((i) => i.col === "wont" || i.col === "could").length / items.length) * 100)
    : 0;

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">⛨ MoSCoW Scope Cutter</span>
        <span className="badge rec-badge">Noise Trimmed: {cutPct}%</span>
      </div>

      <form
        className="matrix-form"
        style={{ gridTemplateColumns: "1fr auto" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist([...items, { id: Date.now(), text: draft.trim(), col: "should" }]);
          setDraft("");
        }}
      >
        <input
          type="text"
          placeholder="Add a feature, step, or worry to trim..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="secondary-btn">Add</button>
      </form>

      <div className="matrix-grid">
        {MOSCOW_COLS.map((c) => (
          <div key={c.key} className={`matrix-cell ${c.cls}`}>
            <div className="matrix-head">
              <strong>{c.label}</strong>
              <span className="muted small">
                {items.filter((i) => i.col === c.key).length} items
              </span>
            </div>
            <ul className="matrix-list">
              {items
                .filter((i) => i.col === c.key)
                .map((it) => (
                  <li key={it.id} style={{ flexDirection: "column", alignItems: "stretch" }}>
                    <span>{it.text}</span>
                    <div className="matrix-actions">
                      {MOSCOW_COLS.filter((o) => o.key !== c.key).map((o) => (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() =>
                            persist(items.map((x) => (x.id === it.id ? { ...x, col: o.key } : x)))
                          }
                        >
                          →{o.short}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * ABCDE Consequence Eliminator:
 * Auto-sorts tasks A1..E by consequence severity and rewards eliminating E-tasks!
 */
const GRADES = ["A", "B", "C", "D", "E"];
const GRADE_DESC = {
  A: "Serious consequence if skipped",
  B: "Mild consequence",
  C: "Nice to do",
  D: "Delegate",
  E: "Eliminate!",
};

export function AbcdeRankEngine({ coreFocus, initialData, onSave }) {
  const [items, setItems] = useState(() =>
    Array.isArray(initialData?.items) && initialData.items.length
      ? initialData.items
      : [{ id: 1, text: coreFocus, grade: "A", eliminated: false }]
  );
  const [draft, setDraft] = useState("");
  const [grade, setGrade] = useState("B");

  const persist = useCallback(
    (next) => {
      setItems(next);
      if (onSave) onSave({ items: next });
    },
    [onSave]
  );

  const sorted = [...items].sort((a, b) => a.grade.localeCompare(b.grade));
  const eliminatedCount = items.filter((i) => i.eliminated).length;

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">A–E Consequence Sorter</span>
        <span className="badge rec-badge">Dropped Load: {eliminatedCount}</span>
      </div>

      <form
        className="matrix-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist([...items, { id: Date.now(), text: draft.trim(), grade, eliminated: false }]);
          setDraft("");
        }}
      >
        <input
          type="text"
          placeholder="Add a task competing for today..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <select value={grade} onChange={(e) => setGrade(e.target.value)}>
          {GRADES.map((g) => (
            <option key={g} value={g}>{g} — {GRADE_DESC[g]}</option>
          ))}
        </select>
        <button type="submit" className="secondary-btn">Rank</button>
      </form>

      <div className="ladder-list">
        {sorted.map((it) => (
          <div key={it.id} className={`ladder-row ${it.eliminated ? "done" : "unlocked"}`}>
            <span className={`grade-pill grade-${it.grade}`}>{it.grade}</span>
            <div style={{ flex: 1 }}>
              <strong>{it.text}</strong>
              <div className="muted small">{GRADE_DESC[it.grade]}</div>
            </div>
            <div className="matrix-actions">
              <select
                style={{ width: "auto", padding: "0.25rem 0.4rem" }}
                value={it.grade}
                onChange={(e) =>
                  persist(items.map((x) => (x.id === it.id ? { ...x, grade: e.target.value } : x)))
                }
              >
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              {it.grade === "E" && (
                <button
                  type="button"
                  className="mini-complete"
                  onClick={() =>
                    persist(items.map((x) => (x.id === it.id ? { ...x, eliminated: !x.eliminated } : x)))
                  }
                >
                  {it.eliminated ? "Restore" : "Drop ✓"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Mind Sweep & Park Engine:
 * Rapid capture inbox where each thought gets 1-click routed into
 * Active Focus (MAX 1!) OR Parked for Later.
 */
export function MindSweepEngine({ coreFocus, initialData, onSave }) {
  const [loops, setLoops] = useState(() => initialData?.loops || []);
  const [activeOne, setActiveOne] = useState(initialData?.activeOne || coreFocus);
  const [parked, setParked] = useState(() => initialData?.parked || []);
  const [draft, setDraft] = useState("");

  const persist = useCallback(
    (nextLoops, nextOne, nextParked) => {
      setLoops(nextLoops);
      setActiveOne(nextOne);
      setParked(nextParked);
      if (onSave) onSave({ loops: nextLoops, activeOne: nextOne, parked: nextParked });
    },
    [onSave]
  );

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">🧹 Rapid Mind-Sweep Triage</span>
        <span className="muted small">Capture every open loop, then park all except ONE.</span>
      </div>

      <form
        className="matrix-form"
        style={{ gridTemplateColumns: "1fr auto" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          persist([...loops, { id: Date.now(), text: draft.trim() }], activeOne, parked);
          setDraft("");
        }}
      >
        <input
          type="text"
          placeholder="Press Enter to dump a looping thought..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="secondary-btn">Dump</button>
      </form>

      {loops.length > 0 && (
        <div className="ladder-list" style={{ marginBottom: "0.75rem" }}>
          {loops.map((lp) => (
            <div key={lp.id} className="ladder-row unlocked">
              <span style={{ flex: 1 }}>{lp.text}</span>
              <div className="matrix-actions">
                <button
                  type="button"
                  className="mini-complete"
                  onClick={() =>
                    persist(
                      loops.filter((x) => x.id !== lp.id),
                      lp.text,
                      activeOne ? [...parked, activeOne] : parked
                    )
                  }
                >
                  Make #1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persist(
                      loops.filter((x) => x.id !== lp.id),
                      activeOne,
                      [...parked, lp.text]
                    )
                  }
                >
                  Park →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="problem-action-pair">
        <div className="pair-box action">
          <span className="step-eyebrow">🎯 Active Focus (Max 1)</span>
          <p><strong>{activeOne || "Pick one loop above"}</strong></p>
        </div>
        <div className="pair-box problem">
          <span className="step-eyebrow">🅿 Parked Safely ({parked.length})</span>
          {parked.length === 0 ? (
            <p className="muted small">Nothing parked yet.</p>
          ) : (
            <div className="chip-row" style={{ marginTop: "0.35rem" }}>
              {parked.map((p, idx) => (
                <span key={`${p}-${idx}`} className="badge subtle">{p}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
