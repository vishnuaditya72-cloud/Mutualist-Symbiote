import { useState, useMemo, useEffect, useCallback } from "react";
import { CATEGORIES, FRAMEWORKS, FRAMEWORK_MAP } from "../data/frameworks.js";
import { useLocalStorage } from "../hooks/useLocalStorage.js";
import { StrategyIcon } from "./StrategyIcon.jsx";

/**
 * Custom Beginner Order:
 * Starts with gentle, easy-to-try action categories before deeper mindset methods.
 */
const BEGINNER_CATEGORY_ORDER = [
  "All",
  "Starting",
  "Focus",
  "Overwhelm",
  "Planning",
  "Prioritizing",
  "Bounce-Back",
  "Perfectionism",
  "Energy",
];

const BLOCKER_CATEGORY_BOOST = {
  "I can't start": "Starting",
  "I keep getting distracted": "Focus",
  "I feel overwhelmed": "Overwhelm",
  "I am exhausted": "Energy",
  "I am stuck perfecting": "Perfectionism",
  "I am overthinking": "Bounce-Back",
  "I am afraid of failing": "Bounce-Back",
  "I don't feel confident": "Bounce-Back",
};

const CATEGORY_GIFS = {
  All: "/gifs/strategies/values_compass.gif",
  Starting: "/gifs/strategies/two_minute_rule.gif",
  Focus: "/gifs/strategies/pomodoro.gif",
  Overwhelm: "/gifs/strategies/mind_sweep.gif",
  Planning: "/gifs/strategies/time_blocking.gif",
  Prioritizing: "/gifs/strategies/eisenhower.gif",
  "Bounce-Back": "/gifs/strategies/self_compassion.gif",
  Perfectionism: "/gifs/strategies/ugly_first_draft.gif",
  Energy: "/gifs/strategies/energy_batching.gif",
};

const CATEGORY_DIALOGUES = {
  All: "Show me everything — let's look around together.",
  Starting: "Stuck on step one? Let's make starting effortless.",
  Focus: "Quiet the noise and stay with one thing for a bit.",
  Overwhelm: "Too much at once? Let's unload it and breathe.",
  Planning: "Let's turn a messy day into a calm, clear plan.",
  Prioritizing: "Not sure what comes first? Let's pick what matters.",
  "Bounce-Back": "Having a rough moment? Let's reset gently together.",
  Perfectionism: "Done beats perfect — let's just put something down.",
  Energy: "Running low today? Let's match tasks to your battery.",
};

const CATEGORY_KEYWORDS = {
  Starting: ["start", "begin", "first", "tiny", "minute", "launch", "procrastinat", "stuck"],
  Focus: ["focus", "pomodoro", "sprint", "distract", "phone", "scroll", "deep", "flow", "timer"],
  Overwhelm: ["overwhelm", "chaos", "too much", "stress", "anxious", "mind", "sweep", "mess"],
  Planning: ["plan", "schedule", "calendar", "block", "day", "time", "list", "study", "routine"],
  Prioritizing: ["priorit", "important", "urgent", "matrix", "frog", "decide", "choose", "rank"],
  "Bounce-Back": ["fail", "fear", "worry", "doubt", "overthink", "burnout", "sad", "low", "reset", "calm"],
  Perfectionism: ["perfect", "draft", "ugly", "polish", "finish", "ship", "good enough"],
  Energy: ["tired", "exhaust", "energy", "sleep", "drain", "batch", "rest", "battery"],
};

function normalizeCategoryOrder(saved, fallback = BEGINNER_CATEGORY_ORDER) {
  const valid = new Set(CATEGORIES);
  const next = Array.isArray(saved) ? saved.filter((c) => valid.has(c)) : [];
  for (const cat of fallback) {
    if (valid.has(cat) && !next.includes(cat)) next.push(cat);
  }
  for (const cat of CATEGORIES) {
    if (!next.includes(cat)) next.push(cat);
  }
  return next;
}

function isSameOrder(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((item, idx) => item === b[idx]);
}

function computeAdaptiveCategories({ usage = {}, session = null, text = "" }) {
  const nonAll = BEGINNER_CATEGORY_ORDER.filter((c) => c !== "All");
  const scores = new Map();
  let totalSignal = 0;

  for (const cat of nonAll) {
    const useCount = Number(usage?.[cat]) || 0;
    const cappedUsage = Math.min(useCount, 12) * 1.2;
    scores.set(cat, cappedUsage);
    if (useCount > 0) totalSignal += useCount;
  }

  // Boost from session recommended frameworks
  const recs = Array.isArray(session?.recommendedFrameworks)
    ? session.recommendedFrameworks
    : [];
  for (const item of recs) {
    const cat = FRAMEWORK_MAP.get(item?.id)?.category;
    if (cat && scores.has(cat)) {
      scores.set(cat, scores.get(cat) + 4);
      totalSignal += 1;
    }
  }

  // Boost from selected blocker
  const blockerCat = BLOCKER_CATEGORY_BOOST[session?.selectedBlocker];
  if (blockerCat && scores.has(blockerCat)) {
    scores.set(blockerCat, scores.get(blockerCat) + 3);
    totalSignal += 1;
  }

  // Boost from active content / goal / search text
  const lowered = String(text || "").toLowerCase();
  if (lowered.trim().length >= 3) {
    for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      if (!scores.has(cat)) continue;
      let hits = 0;
      for (const kw of keywords) {
        if (lowered.includes(kw)) hits += 1;
      }
      if (hits > 0) {
        scores.set(cat, scores.get(cat) + Math.min(hits * 2, 6));
        totalSignal += 1;
      }
    }
  }

  const sorted = [...nonAll].sort((a, b) => {
    const diff = (scores.get(b) || 0) - (scores.get(a) || 0);
    if (diff !== 0) return diff;
    // Tie-breaker: beginner-friendly custom order
    return BEGINNER_CATEGORY_ORDER.indexOf(a) - BEGINNER_CATEGORY_ORDER.indexOf(b);
  });

  return {
    categories: ["All", ...sorted],
    mode: totalSignal > 0 ? "adaptive" : "beginner",
  };
}

const UNIQUE_TOOL_LABELS = {
  pomodoro: "25/5 Focus Cycle Timer & Distraction Tracker",
  two_minute_rule: "120-Second Spark Timer + Momentum Decision Fork",
  eat_the_frog: "Boss-Battle Frog HP Bar (3-Bite Crusher)",
  eisenhower: "4-Quadrant Urgent vs. Important Matrix",
  time_blocking: "Visual Day Schedule & Protected Block Timeline",
  ivy_lee: "Strict #1-Locked Priority Ladder (Max 6)",
  one_three_five: "1 Big / 3 Medium / 5 Small Tiered Slot Board",
  moscow: "Must / Should / Could / Won't Scope Cutter",
  abcde: "A→E Consequence Sorter & Eliminator",
  woop: "4-Step WOOP Wizard + If–Then Reflex Card",
  five_second_launch: "5-4-3-2-1 Launch Pad + 8m Motion Sprint",
  ugly_first_draft: "Backspace-Locked Ugly Draft Sprint Editor",
  mind_sweep: "Rapid Thought Capture & 1-Click Triage Inbox",
  energy_batching: "Live 3-Level Battery Task Matcher",
  flowtime: "Count-UP Flow Stopwatch + Auto Break Calculator",
  behavioral_activation: "Action-Before-Mood Ladder & Live Mood Shift Delta",
  opposite_action: "Urge-Flipper Card + 60-Second Opposite Move Timer",
  self_compassion: "3-Card Self-Compassion Reframe Wizard",
  control_circle: "Stoic Inner vs. Outer Control Ring Sorter",
  grounding_54321: "5-Sense Calm Grounding Interactive Checklist",
  non_zero_day: "1% Floor Builder + NO ZERO TODAY Stamp",
  cognitive_defusion: "ACT 3-Lens Thought-Unsticker & Weight Slider",
  fear_setting: "4-Part Worst-Case, Prevent, Repair & Cost Map",
  values_compass: "Pick-2 Core Values Selector & Aligned Action",
  worry_time: "Scheduled Worry Postponement Lock-Box Vault",
};

export function FrameworkPickerPage({
  session,
  loading,
  loadingFrameworkId = null,
  onChooseFramework,
  onBackToCheckIn,
}) {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [customGoal, setCustomGoal] = useState(session?.coreFocus || "");
  const [focusedFramework, setFocusedFramework] = useState(null);
  const [showAll, setShowAll] = useState(() => !session?.recommendedFrameworks?.length);
  const [savedOrder, setSavedOrder, resetOrder] = useLocalStorage(
    "ac_category_order_v1",
    null
  );
  const [categoryUsage, setCategoryUsage] = useLocalStorage(
    "ac_category_usage_v1",
    {}
  );
  // Snapshot saved usage for this visit so chips don't jump under the cursor on click
  const [usageSnapshot] = useState(() => categoryUsage);
  const [draggedCat, setDraggedCat] = useState(null);
  const [dragOverCat, setDragOverCat] = useState(null);
  const [hoveredCat, setHoveredCat] = useState(null);

  const hasManualOrder = useMemo(
    () => Array.isArray(savedOrder) && savedOrder.length > 0 && !isSameOrder(savedOrder, CATEGORIES),
    [savedOrder]
  );

  const adaptiveResult = useMemo(
    () =>
      computeAdaptiveCategories({
        usage: usageSnapshot,
        session,
        text: `${session?.coreFocus || ""} ${customGoal || ""} ${search || ""}`,
      }),
    [usageSnapshot, session, customGoal, search]
  );

  const orderedCategories = useMemo(
    () =>
      hasManualOrder
        ? normalizeCategoryOrder(savedOrder, adaptiveResult.categories)
        : adaptiveResult.categories,
    [hasManualOrder, savedOrder, adaptiveResult.categories]
  );

  const orderMode = hasManualOrder ? "manual" : adaptiveResult.mode;

  const trackCategoryUse = useCallback(
    (cat, weight = 1) => {
      if (!cat || cat === "All") return;
      setCategoryUsage((prev) => ({
        ...prev,
        [cat]: Math.min(99, (Number(prev?.[cat]) || 0) + weight),
      }));
    },
    [setCategoryUsage]
  );

  const handleSelectCategory = useCallback(
    (cat) => {
      setCategory(cat);
      trackCategoryUse(cat, 1);
    },
    [trackCategoryUse]
  );

  const handleOpenPath = useCallback(
    (fw) => {
      trackCategoryUse(fw?.category, 1);
      setFocusedFramework(fw);
    },
    [trackCategoryUse]
  );

  const handleStartPath = useCallback(
    (fw, goal) => {
      trackCategoryUse(fw?.category, 2);
      onChooseFramework(fw.id, goal);
    },
    [onChooseFramework, trackCategoryUse]
  );

  const handleCatDragStart = useCallback((e, cat) => {
    setDraggedCat(cat);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", cat);
  }, []);

  const handleCatDragOver = useCallback(
    (e, targetCat) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (targetCat !== dragOverCat) setDragOverCat(targetCat);
    },
    [dragOverCat]
  );

  const handleCatDrop = useCallback(
    (e, targetCat) => {
      e.preventDefault();
      const sourceCat = draggedCat || e.dataTransfer.getData("text/plain");
      setDraggedCat(null);
      setDragOverCat(null);
      if (!sourceCat || sourceCat === targetCat) return;

      const list = [...orderedCategories];
      const fromIdx = list.indexOf(sourceCat);
      const toIdx = list.indexOf(targetCat);
      if (fromIdx === -1 || toIdx === -1) return;

      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      setSavedOrder(list);
    },
    [draggedCat, orderedCategories, setSavedOrder]
  );

  const handleCatDragEnd = useCallback(() => {
    setDraggedCat(null);
    setDragOverCat(null);
  }, []);

  useEffect(() => {
    setCustomGoal(session?.coreFocus || "");
    setShowAll(!session?.recommendedFrameworks?.length);
  }, [session?.id, session?.coreFocus, session?.recommendedFrameworks?.length]);

  const recommendedMap = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(session?.recommendedFrameworks)
      ? session.recommendedFrameworks
      : [];
    for (const item of list) {
      if (item?.id) map.set(item.id, item.reason);
    }
    return map;
  }, [session]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = FRAMEWORKS.filter((fw) => {
      if (category !== "All" && fw.category !== category) return false;
      if (!q) return true;
      return (
        fw.name.toLowerCase().includes(q) ||
        fw.tagline.toLowerCase().includes(q) ||
        fw.bestFor.toLowerCase().includes(q) ||
        fw.category.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const aRec = recommendedMap.has(a.id) ? 0 : 1;
      const bRec = recommendedMap.has(b.id) ? 0 : 1;
      return aRec - bRec;
    });

    // Keep the screen serene: show ONLY Top 3 recommended paths unless user asks for all 25
    if (!showAll && recommendedMap.size > 0 && category === "All" && !q) {
      return list.filter((fw) => recommendedMap.has(fw.id)).slice(0, 3);
    }
    return list;
  }, [category, search, recommendedMap, showAll]);

  // Focused Single-Path Route View (Problem Statement -> Associated Action -> 4-Stage Map)
  if (focusedFramework) {
    const fw = focusedFramework;
    const recReason = recommendedMap.get(fw.id);
    const problemText =
      session?.coreFocus || customGoal.trim() || "Describe your task below before starting";

    return (
      <div className="stack page-enter">
        <div className="card path-detail-card">
          <div className="row-between wrap">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setFocusedFramework(null)}
            >
              ← All 25 Paths
            </button>
            <div className="badge-group">
              {recReason && <span className="badge rec-badge">Recommended for You</span>}
              <span className="badge">{fw.category}</span>
              <span className="badge subtle">{fw.defaultMinutes} min</span>
            </div>
          </div>

          <div className="path-detail-head">
            <StrategyIcon fw={fw} size="lg" />
            <div>
              <div className="step-eyebrow">Selected Productivity Path</div>
              <h2>{fw.name}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fw.overview || fw.tagline}
              </p>
            </div>
          </div>

          <div className="problem-action-pair">
            <div className="pair-box problem">
              <span className="step-eyebrow">Problem It Solves</span>
              <p>
                <strong>{fw.bestFor}</strong>
              </p>
              {recReason && <p className="rec-reason" style={{ marginTop: "0.4rem" }}>{recReason}</p>}
            </div>

            <div className="pair-box action">
              <span className="step-eyebrow">Associated Action & Tool</span>
              <p>
                <strong>{UNIQUE_TOOL_LABELS[fw.id] || "Guided Step Runner"}</strong>
              </p>
              <p className="muted small" style={{ margin: "0.3rem 0 0" }}>
                Your prompt: <em>{problemText}</em>
              </p>
            </div>
          </div>

          {!session && (
            <div className="goal-input-row">
              <label htmlFor="path-goal-input">
                <strong>What task are you applying {fw.name} to?</strong>
              </label>
              <input
                id="path-goal-input"
                type="text"
                placeholder="e.g., Finish my presentation slides, Study chapter 4..."
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
              />
            </div>
          )}

          <div className="divider-pad">
            <h3>Your 4-Stage Guided Journey</h3>
            <div className="journey-map-row">
              <div className="map-step">
                <img src="/gifs/strategies/grounding_54321.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
                <span>Problem & Calm Reset</span>
              </div>
              <div className="map-step">
                <StrategyIcon fw={fw} size="sm" />
                <span>{fw.name} Action Tool</span>
              </div>
              <div className="map-step">
                <img src="/gifs/strategies/two_minute_rule.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
                <span>One Active Step at a Time</span>
              </div>
              <div className="map-step">
                <img src="/gifs/strategies/non_zero_day.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
                <span>Reflect & Log Win</span>
              </div>
            </div>
          </div>

          <div className="stage-footer">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setFocusedFramework(null)}
            >
              ← Pick Another Path
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={loading}
              onClick={() => handleStartPath(fw, customGoal)}
            >
              {loadingFrameworkId === fw.id
                ? "Preparing journey..."
                : `Start ${fw.name} Journey →`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="row-between wrap">
          <div>
            <div className="step-eyebrow eyebrow-with-icon">
              <img
                src="/gifs/strategies/values_compass.gif"
                alt=""
                aria-hidden="true"
                className="inline-gif-icon sm"
              />
              <span>
                {!showAll && recommendedMap.size > 0
                  ? "Step 2 • Your Top 3 Calm Matches"
                  : recommendedMap.size > 0
                    ? "Manual Choice • All 25 Paths"
                    : "Pick It Yourself • All 25 Paths"}
              </span>
            </div>
            <h2>
              {!showAll && recommendedMap.size > 0
                ? "Pick One Path That Feels Right"
                : "Choose a path to explore"}
            </h2>
            {(showAll || recommendedMap.size === 0) && (
              <p className="muted small" style={{ margin: "0.2rem 0 0" }}>
                {recommendedMap.size > 0
                  ? "Your top 3 matches are shown first. Browse below to pick any other path yourself."
                  : "You're picking manually. Search or filter below, tap Open Path to read how it works, or hit Start when ready."}
              </p>
            )}
          </div>
          <div className="action-row wrap">
            {recommendedMap.size > 0 && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setShowAll((s) => !s)}
              >
                {showAll ? "Show Top 3 Only" : "Explore all 25 paths"}
              </button>
            )}
            <button type="button" className="secondary-btn" onClick={onBackToCheckIn}>
              ← Back
            </button>
          </div>
        </div>

        {session ? (
          <div className="grounding">
            <strong>Your focus:</strong> {session.coreFocus}
          </div>
        ) : (
          <div className="goal-input-row">
            <label htmlFor="custom-goal">
              <strong>What are you working on? (optional)</strong>
            </label>
            <input
              id="custom-goal"
              type="text"
              placeholder="e.g., Finish login API, Study chapter 4, Write proposal..."
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
            />
          </div>
        )}

        {(showAll || recommendedMap.size === 0) && (
          <div className="toolbar">
            <input
              type="search"
              className="search-input"
              placeholder="Search by problem or method (e.g., distraction, bounce-back, draft)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="chip-dnd-toolbar">
              <div className="chip-row" role="list" aria-label="Reorderable category filters">
                {orderedCategories.map((cat, idx) => {
                  const isDragging = draggedCat === cat;
                  const isDragOver = dragOverCat === cat && draggedCat && draggedCat !== cat;
                  const showDialogue = hoveredCat === cat && !draggedCat && CATEGORY_DIALOGUES[cat];
                  const alignClass =
                    idx <= 1
                      ? "align-start"
                      : idx >= orderedCategories.length - 2
                        ? "align-end"
                        : "align-center";
                  return (
                    <div
                      key={cat}
                      role="listitem"
                      className="chip-dnd-item"
                      onMouseEnter={() => setHoveredCat(cat)}
                      onMouseLeave={() => setHoveredCat((prev) => (prev === cat ? null : prev))}
                    >
                      {showDialogue && (
                        <div className={`chip-dialogue ${alignClass}`} role="tooltip">
                          {CATEGORY_GIFS[cat] && (
                            <img
                              src={CATEGORY_GIFS[cat]}
                              alt=""
                              aria-hidden="true"
                              className="inline-gif-icon xs"
                            />
                          )}
                          <span>“{CATEGORY_DIALOGUES[cat]}”</span>
                        </div>
                      )}
                      <button
                        type="button"
                        draggable
                        aria-label={`${cat}: ${CATEGORY_DIALOGUES[cat] || ""} Click to filter, drag to reorder.`}
                        className={`chip draggable-chip pill-with-gif ${category === cat ? "active" : ""} ${
                          isDragging ? "is-dragging" : ""
                        } ${isDragOver ? "is-drag-over" : ""}`}
                        onFocus={() => setHoveredCat(cat)}
                        onBlur={() => setHoveredCat((prev) => (prev === cat ? null : prev))}
                        onClick={() => handleSelectCategory(cat)}
                        onDragStart={(e) => {
                          setHoveredCat(null);
                          handleCatDragStart(e, cat);
                        }}
                        onDragOver={(e) => handleCatDragOver(e, cat)}
                        onDragLeave={() => {
                          if (dragOverCat === cat) setDragOverCat(null);
                        }}
                        onDrop={(e) => handleCatDrop(e, cat)}
                        onDragEnd={handleCatDragEnd}
                      >
                        {CATEGORY_GIFS[cat] && (
                          <img
                            src={CATEGORY_GIFS[cat]}
                            alt=""
                            aria-hidden="true"
                            className="inline-gif-icon xs"
                          />
                        )}
                        <span>{cat}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="chip-dnd-meta">
                <span className="muted small">
                  {orderMode === "beginner"
                    ? "Beginner order · Drag to customize"
                    : orderMode === "adaptive"
                      ? "Ordered for you & your content · Drag to customize"
                      : "Custom order · Drag to reorder"}
                </span>
                {hasManualOrder && (
                  <button
                    type="button"
                    className="quiet-link small"
                    onClick={resetOrder}
                  >
                    Use smart order
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="framework-grid">
        {filtered.map((fw) => {
          const recReason = recommendedMap.get(fw.id);
          return (
            <article
              key={fw.id}
              className={`card framework-card clean-fw-card ${recReason ? "recommended" : ""}`}
            >
              <div className="row-between">
                <StrategyIcon fw={fw} size="md" />
                <div className="badge-group">
                  {recReason && <span className="badge rec-badge">Recommended</span>}
                  <span className="badge subtle">{fw.defaultMinutes}m</span>
                </div>
              </div>

              <h3>{fw.name}</h3>
              <p className="fw-overview">{fw.overview || fw.tagline}</p>
              <p className="fw-problem">
                <strong>Best when:</strong> {fw.bestFor}
              </p>
              <p className="muted small" style={{ margin: 0 }}>
                <strong>Action:</strong> {UNIQUE_TOOL_LABELS[fw.id] || fw.tagline}
              </p>

              <div className="action-row" style={{ marginTop: "auto", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ flex: 1 }}
                  onClick={() => handleOpenPath(fw)}
                >
                  Open Path
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ flex: 1 }}
                  disabled={loading}
                  onClick={() => handleStartPath(fw, customGoal)}
                >
                  {loadingFrameworkId === fw.id ? "Preparing journey..." : "Start →"}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card subtle-card">
          <p>No paths match "{search}". Try clearing your search.</p>
        </div>
      )}
    </div>
  );
}
