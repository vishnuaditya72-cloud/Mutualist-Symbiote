import { useState, useEffect, useCallback } from "react";

const QUADRANTS = [
  { key: "do", title: "Do First", subtitle: "Urgent & Important", accent: "q-do" },
  { key: "schedule", title: "Schedule", subtitle: "Important, Not Urgent", accent: "q-schedule" },
  { key: "delegate", title: "Delegate", subtitle: "Urgent, Less Important", accent: "q-delegate" },
  { key: "drop", title: "Drop / Park", subtitle: "Neither Urgent Nor Important", accent: "q-drop" },
];

function buildInitialBoard(initialData, coreFocus) {
  return {
    do: Array.isArray(initialData?.do)
      ? initialData.do
      : coreFocus
        ? [coreFocus]
        : [],
    schedule: Array.isArray(initialData?.schedule) ? initialData.schedule : [],
    delegate: Array.isArray(initialData?.delegate) ? initialData.delegate : [],
    drop: Array.isArray(initialData?.drop) ? initialData.drop : [],
  };
}

export function EisenhowerBoard({ initialData, coreFocus, onSave }) {
  const [board, setBoard] = useState(() => buildInitialBoard(initialData, coreFocus));
  const [draft, setDraft] = useState("");
  const [target, setTarget] = useState("do");

  useEffect(() => {
    setBoard(buildInitialBoard(initialData, coreFocus));
  }, [initialData, coreFocus]);

  const persist = useCallback(
    (next) => {
      setBoard(next);
      if (onSave) onSave(next);
    },
    [onSave]
  );

  const addItem = useCallback(
    (e) => {
      e.preventDefault();
      if (!draft.trim()) return;
      persist({
        ...board,
        [target]: [...board[target], draft.trim()],
      });
      setDraft("");
    },
    [board, draft, persist, target]
  );

  const moveItem = useCallback(
    (fromKey, idx, toKey) => {
      const item = board[fromKey][idx];
      persist({
        ...board,
        [fromKey]: board[fromKey].filter((_, i) => i !== idx),
        [toKey]: [...board[toKey], item],
      });
    },
    [board, persist]
  );

  const removeItem = useCallback(
    (fromKey, idx) => {
      persist({
        ...board,
        [fromKey]: board[fromKey].filter((_, i) => i !== idx),
      });
    },
    [board, persist]
  );

  return (
    <div className="tool-panel">
      <h3>Interactive Eisenhower Matrix</h3>
      <form className="matrix-form" onSubmit={addItem}>
        <input
          type="text"
          placeholder="Add a competing task..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          {QUADRANTS.map((q) => (
            <option key={q.key} value={q.key}>
              {q.title}
            </option>
          ))}
        </select>
        <button type="submit" className="secondary-btn">
          Add
        </button>
      </form>

      <div className="matrix-grid">
        {QUADRANTS.map((q) => (
          <div key={q.key} className={`matrix-cell ${q.accent}`}>
            <div className="matrix-head">
              <strong>{q.title}</strong>
              <span className="muted small">{q.subtitle}</span>
            </div>
            {board[q.key].length === 0 ? (
              <p className="muted small">Empty</p>
            ) : (
              <ul className="matrix-list">
                {board[q.key].map((item, idx) => (
                  <li key={`${q.key}-${idx}`}>
                    <span>{item}</span>
                    <div className="matrix-actions">
                      {q.key !== "do" && (
                        <button
                          type="button"
                          onClick={() => moveItem(q.key, idx, "do")}
                          title="Move to Do First"
                        >
                          ↑ Do
                        </button>
                      )}
                      {q.key !== "schedule" && (
                        <button
                          type="button"
                          onClick={() => moveItem(q.key, idx, "schedule")}
                          title="Move to Schedule"
                        >
                          Sched
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(q.key, idx)}
                        title="Remove"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
