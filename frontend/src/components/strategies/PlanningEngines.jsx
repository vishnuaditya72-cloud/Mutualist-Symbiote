import { useState, useCallback } from "react";

/**
 * Time Blocking Engine:
 * Visual daily schedule builder with color-coded blocks & live total focus minutes.
 */
const BLOCK_KINDS = [
  { id: "deep", label: "Deep Focus", color: "#c86d44" },
  { id: "break", label: "Recovery Break", color: "#3d7a5a" },
  { id: "admin", label: "Quick Admin", color: "#3f7a96" },
  { id: "review", label: "Wrap-Up", color: "#7646c4" },
];

export function TimeBlockingEngine({ coreFocus, initialData, onSave }) {
  const [blocks, setBlocks] = useState(() =>
    Array.isArray(initialData?.blocks) && initialData.blocks.length
      ? initialData.blocks
      : [
          { id: 1, start: "09:00", minutes: 45, title: coreFocus, kind: "deep" },
          { id: 2, start: "09:45", minutes: 15, title: "Stretch & water", kind: "break" },
        ]
  );
  const [start, setStart] = useState("10:00");
  const [minutes, setMinutes] = useState(30);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("deep");

  const persist = useCallback(
    (next) => {
      setBlocks(next);
      if (onSave) onSave({ blocks: next });
    },
    [onSave]
  );

  const addBlock = useCallback(
    (e) => {
      e.preventDefault();
      if (!title.trim()) return;
      const next = [...blocks, { id: Date.now(), start, minutes: Number(minutes), title: title.trim(), kind }].sort(
        (a, b) => a.start.localeCompare(b.start)
      );
      persist(next);
      setTitle("");
    },
    [blocks, kind, minutes, persist, start, title]
  );

  const totalDeep = blocks.filter((b) => b.kind === "deep").reduce((s, b) => s + b.minutes, 0);

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">▦ Visual Time-Block Timeline</span>
        <span className="badge rec-badge">{totalDeep}m Deep Work Protected</span>
      </div>

      <form className="tb-form" onSubmit={addBlock}>
        <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          <option value={15}>15 min</option>
          <option value={25}>25 min</option>
          <option value={30}>30 min</option>
          <option value={45}>45 min</option>
          <option value={60}>60 min</option>
          <option value={90}>90 min</option>
        </select>
        <input
          type="text"
          placeholder="Block label..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {BLOCK_KINDS.map((k) => (
            <option key={k.id} value={k.id}>{k.label}</option>
          ))}
        </select>
        <button type="submit" className="primary-btn">Add Block</button>
      </form>

      <div className="tb-timeline">
        {blocks.map((b) => {
          const meta = BLOCK_KINDS.find((k) => k.id === b.kind) || BLOCK_KINDS[0];
          return (
            <div
              key={b.id}
              className="tb-slot"
              style={{ borderLeftColor: meta.color }}
            >
              <span className="tb-time">{b.start}</span>
              <div className="tb-body">
                <strong>{b.title}</strong>
                <span className="muted small">{meta.label} • {b.minutes} min</span>
              </div>
              <button
                type="button"
                className="resolve-btn"
                onClick={() => persist(blocks.filter((x) => x.id !== b.id))}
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

/**
 * Ivy Lee Top 6 Engine:
 * REAL behavioral constraint — items #2 through #6 are LOCKED until #1 is checked off!
 */
export function IvyLeeLadderEngine({ coreFocus, initialData, onSave }) {
  const [items, setItems] = useState(() =>
    Array.isArray(initialData?.items) && initialData.items.length
      ? initialData.items
      : [{ id: 1, text: coreFocus, done: false }]
  );
  const [draft, setDraft] = useState("");

  const persist = useCallback(
    (next) => {
      setItems(next);
      if (onSave) onSave({ items: next });
    },
    [onSave]
  );

  const firstIncompleteIdx = items.findIndex((it) => !it.done);

  const addItem = useCallback(
    (e) => {
      e.preventDefault();
      if (!draft.trim() || items.length >= 6) return;
      persist([...items, { id: Date.now(), text: draft.trim(), done: false }]);
      setDraft("");
    },
    [draft, items, persist]
  );

  const move = useCallback(
    (idx, dir) => {
      const target = idx + dir;
      if (target < 0 || target >= items.length) return;
      const copy = [...items];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      persist(copy);
    },
    [items, persist]
  );

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">⑥ Ivy Lee Strict Ladder ({items.length}/6)</span>
        <span className="muted small">Rule: Next task unlocks only after #1 is done!</span>
      </div>

      <form className="matrix-form" style={{ gridTemplateColumns: "1fr auto" }} onSubmit={addItem}>
        <input
          type="text"
          placeholder={items.length >= 6 ? "Max 6 tasks reached — focus on #1!" : "Add task (cap 6)..."}
          disabled={items.length >= 6}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="secondary-btn" disabled={items.length >= 6}>
          Add
        </button>
      </form>

      <div className="ladder-list">
        {items.map((item, idx) => {
          const isUnlocked = item.done || idx === firstIncompleteIdx;
          return (
            <div
              key={item.id}
              className={`ladder-row ${item.done ? "done" : isUnlocked ? "unlocked" : "locked"}`}
            >
              <span className="step-dot">{item.done ? "✓" : isUnlocked ? idx + 1 : "🔒"}</span>
              <span className="ladder-text">{item.text}</span>
              <div className="matrix-actions">
                {!item.done && (
                  <>
                    <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0}>↑</button>
                    <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1}>↓</button>
                  </>
                )}
                {isUnlocked && (
                  <button
                    type="button"
                    className="mini-complete"
                    onClick={() =>
                      persist(items.map((it) => (it.id === item.id ? { ...it, done: !it.done } : it)))
                    }
                  >
                    {item.done ? "Undo" : "Done ✓"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 1-3-5 Rule Engine:
 * Visual tiered capacity board: exactly 1 Big, 3 Medium, 5 Small wins!
 */
export function OneThreeFiveEngine({ coreFocus, initialData, onSave }) {
  const [tiers, setTiers] = useState(() =>
    initialData?.tiers || {
      big: [{ id: 1, text: coreFocus, done: false }],
      medium: [],
      small: [],
    }
  );
  const [draft, setDraft] = useState("");
  const [bucket, setBucket] = useState("medium");

  const caps = { big: 1, medium: 3, small: 5 };
  const totalSlots = 9;
  const doneCount = [...tiers.big, ...tiers.medium, ...tiers.small].filter((t) => t.done).length;

  const persist = useCallback(
    (next) => {
      setTiers(next);
      if (onSave) onSave({ tiers: next });
    },
    [onSave]
  );

  const add = useCallback(
    (e) => {
      e.preventDefault();
      if (!draft.trim() || tiers[bucket].length >= caps[bucket]) return;
      persist({
        ...tiers,
        [bucket]: [...tiers[bucket], { id: Date.now(), text: draft.trim(), done: false }],
      });
      setDraft("");
    },
    [bucket, draft, persist, tiers]
  );

  const toggle = useCallback(
    (key, id) => {
      persist({
        ...tiers,
        [key]: tiers[key].map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
      });
    },
    [persist, tiers]
  );

  return (
    <div className="engine-box">
      <div className="row-between wrap">
        <span className="badge">◫ Balanced 1-3-5 Slot Board</span>
        <span className="badge rec-badge">{doneCount}/{totalSlots} Wins Checked</span>
      </div>

      <form className="matrix-form" onSubmit={add}>
        <input
          type="text"
          placeholder="Add a realistic task..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <select value={bucket} onChange={(e) => setBucket(e.target.value)}>
          <option value="big">1 Big ({tiers.big.length}/1)</option>
          <option value="medium">3 Medium ({tiers.medium.length}/3)</option>
          <option value="small">5 Small ({tiers.small.length}/5)</option>
        </select>
        <button type="submit" className="secondary-btn" disabled={tiers[bucket].length >= caps[bucket]}>
          Slot In
        </button>
      </form>

      <div className="tier-grid">
        {[
          { key: "big", title: "1 Big Anchor", color: "q-do" },
          { key: "medium", title: "3 Medium Movers", color: "q-schedule" },
          { key: "small", title: "5 Small Warm-Ups", color: "q-delegate" },
        ].map((g) => (
          <div key={g.key} className={`matrix-cell ${g.color}`}>
            <div className="matrix-head">
              <strong>{g.title}</strong>
              <span className="muted small">{tiers[g.key].length}/{caps[g.key]} filled</span>
            </div>
            <ul className="matrix-list">
              {tiers[g.key].map((it) => (
                <li key={it.id} className={it.done ? "item-checked" : ""}>
                  <label className="pin-toggle small" style={{ flex: 1 }}>
                    <input type="checkbox" checked={it.done} onChange={() => toggle(g.key, it.id)} />
                    <span>{it.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
