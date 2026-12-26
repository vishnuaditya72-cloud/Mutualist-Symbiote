import { useState, useMemo, useEffect } from "react";
import { CATEGORIES, FRAMEWORKS } from "../data/frameworks.js";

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
            <span className="fw-icon-lg" aria-hidden="true">
              {fw.icon}
            </span>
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
                <strong>1</strong>
                <span>Problem & Calm Reset</span>
              </div>
              <div className="map-step">
                <strong>2</strong>
                <span>{fw.name} Action Tool</span>
              </div>
              <div className="map-step">
                <strong>3</strong>
                <span>One Active Step at a Time</span>
              </div>
              <div className="map-step">
                <strong>4</strong>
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
              onClick={() => onChooseFramework(fw.id, customGoal)}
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
            <div className="step-eyebrow">
              {!showAll && recommendedMap.size > 0
                ? "Step 2 • Your Top 3 Calm Matches"
                : "All 25 Proven Paths"}
            </div>
            <h2>
              {!showAll && recommendedMap.size > 0
                ? "Pick One Path That Feels Right"
                : "Explore & Choose a Path"}
            </h2>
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
            <div className="chip-row">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  className={`chip ${category === cat ? "active" : ""}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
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
                <span className="fw-icon" aria-hidden="true">
                  {fw.icon}
                </span>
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
                  onClick={() => setFocusedFramework(fw)}
                >
                  Open Path
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ flex: 1 }}
                  disabled={loading}
                  onClick={() => onChooseFramework(fw.id, customGoal)}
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
