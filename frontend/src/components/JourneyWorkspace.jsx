import { useState, useEffect, useCallback } from "react";
import { FRAMEWORK_MAP } from "../data/frameworks.js";
import { PomodoroTimer } from "./PomodoroTimer.jsx";
import { StrategyRouter } from "./strategies/StrategyRouter.jsx";
import { StrategyIcon } from "./StrategyIcon.jsx";
import { CalmBreathWidget } from "./CalmBreathWidget.jsx";
import { pickEvergreenTruth } from "../data/evergreenTruths.js";

const STAGES = [
  { id: "reset", label: "1. Problem & Reset" },
  { id: "tool", label: "2. Path Action Tool" },
  { id: "steps", label: "3. Do Active Step" },
  { id: "wrap", label: "4. Reflect & Wins" },
];

export function JourneyWorkspace({
  session,
  grounding,
  tasks,
  allDone,
  aiWarning,
  loading,
  completing,
  onCompleteTask,
  onShrinkTask,
  onResolveWorry,
  onSaveJourneyData,
  onSaveReflection,
  onLogFocusBlock,
  onBreathRound,
  onSwitchPath,
  onNewCheckIn,
}) {
  const fw = FRAMEWORK_MAP.get(session.selectedFramework) || null;
  const activeTask = tasks.find((t) => t.status === "ACTIVE");
  const completedCount = tasks.filter((t) => t.status === "COMPLETED").length;

  const [stage, setStage] = useState(() => (allDone ? "wrap" : "reset"));
  const [showInlineTimer, setShowInlineTimer] = useState(false);
  const [reflection, setReflection] = useState(session.reflection || "");
  const [reflectionSaved, setReflectionSaved] = useState(false);

  // Reset stage cleanly only when opening a different session/framework
  useEffect(() => {
    setStage(allDone ? "wrap" : "reset");
    setShowInlineTimer(false);
    setReflection(session.reflection || "");
    setReflectionSaved(false);
  }, [session.id, session.selectedFramework]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-advance to Wrap-Up when final step finishes
  useEffect(() => {
    if (allDone && stage === "steps") {
      setStage("wrap");
    }
  }, [allDone, stage]);

  const handleComplete = useCallback(async () => {
    await onCompleteTask();
  }, [onCompleteTask]);

  if (session.safetyTriggered) {
    return (
      <div className="card safety-card">
        <h2>Pause Productivity Today</h2>
        <p>{session.emotionalReset}</p>
        <p className="grounding">{grounding || session.groundingExercise}</p>
      </div>
    );
  }

  return (
    <div className="stack focused-journey">
      {/* Focused Journey Header: Problem -> Path */}
      <div className="card journey-head-card">
        <div className="row-between wrap">
          <div className="journey-path-summary">
            <div className="badge-group">
              {fw && (
                <span className="badge rec-badge badge-with-icon">
                  <StrategyIcon fw={fw} size="sm" />
                  <span>{fw.name}</span>
                </span>
              )}
              <span className="badge">
                {(session.detectedState || "overwhelm").replace(/_/g, " ")}
              </span>
              <span className="badge subtle">
                {completedCount}/{tasks.length} steps done
              </span>
            </div>
            <p className="journey-problem-line">
              <strong>Problem:</strong> {session.coreFocus}
            </p>
          </div>
          <button type="button" className="secondary-btn" onClick={onSwitchPath}>
            ← Change Path
          </button>
        </div>

        {/* Clickable 4-Stage Navigation Tabs */}
        <div className="stage-tabs" role="tablist" aria-label="Journey stages">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={stage === s.id}
              className={`stage-tab ${stage === s.id ? "active" : ""}`}
              onClick={() => setStage(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {aiWarning && <div className="info-banner">{aiWarning}</div>}

      {/* STAGE 1: Problem Statement, Evergreen Truth & Calm Reset */}
      {stage === "reset" && (
        <section className="card stage-panel serene-card page-enter">
          <div className="step-eyebrow">Stage 1 • Understand & Calm Down</div>
          <h2>{session.coreFocus}</h2>

          <blockquote className="evergreen-quote compact">
            <p>
              {session.evergreenTruth ||
                pickEvergreenTruth({
                  detectedState: session.detectedState,
                  selectedBlocker: session.selectedBlocker,
                  seedText: session.brainDump || session.coreFocus,
                }).text}
            </p>
          </blockquote>

          <p className="reset-text">{session.emotionalReset}</p>

          <div className="grounding">
            <strong>30-Second Reset:</strong> {grounding || session.groundingExercise}
          </div>

          <div className="divider-pad">
            <CalmBreathWidget compact onCompleteRound={onBreathRound} />
          </div>

          {session.parkedWorries?.length > 0 && (
            <p className="muted small" style={{ marginTop: "0.75rem" }}>
              {session.parkedWorries.length} unrelated{" "}
              {session.parkedWorries.length === 1 ? "worry is" : "worries are"} safely parked
              for Stage 4 so you can focus on one thing right now.
            </p>
          )}

          <div className="stage-footer">
            <button type="button" className="secondary-btn" onClick={onSwitchPath}>
              ← Back to Paths
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => setStage("tool")}
            >
              Open {fw ? fw.name : "Action Tool"} →
            </button>
          </div>
        </section>
      )}

      {/* STAGE 2: ONLY the Chosen Path's Interactive Action Tool */}
      {stage === "tool" && (
        <section className="card stage-panel page-enter">
          <div className="step-eyebrow eyebrow-with-icon">
            <span>Stage 2 •</span>
            {fw ? (
              <>
                <StrategyIcon fw={fw} size="sm" />
                <span>{fw.name}</span>
              </>
            ) : (
              <span>Path Tool</span>
            )}
          </div>
          <p className="muted small" style={{ margin: "0 0 0.75rem" }}>
            Applying <strong>{fw?.name || "this path"}</strong> directly to:{" "}
            <strong>{session.coreFocus}</strong>
          </p>

          <StrategyRouter
            frameworkId={fw?.id || "pomodoro"}
            session={session}
            activeTaskLabel={activeTask?.physicalAction}
            onSaveData={onSaveJourneyData}
            onLogFocusBlock={onLogFocusBlock}
          />

          <div className="stage-footer">
            <button type="button" className="secondary-btn" onClick={() => setStage("reset")}>
              ← Back to Reset
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => setStage("steps")}
            >
              Start Action Steps →
            </button>
          </div>
        </section>
      )}

      {/* STAGE 3: Distraction-Free Single Active Step */}
      {stage === "steps" && (
        <section className="card stage-panel page-enter">
          {activeTask ? (
            <>
              <div className="row-between wrap">
                <span className="step-eyebrow" style={{ margin: 0 }}>
                  Stage 3 • Step {activeTask.stepOrder} of {tasks.length}
                </span>
                <span className="badge subtle">{activeTask.durationMinutes} min</span>
              </div>

              <div className="progress-track wide-track" style={{ margin: "0.75rem 0 1rem" }}>
                <div
                  className="progress-fill"
                  style={{
                    width: `${tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0}%`,
                  }}
                />
              </div>

              <h2 className="active-action">{activeTask.physicalAction}</h2>
              <p className="muted small" style={{ margin: "0 0 1rem" }}>
                Step title: <strong>{activeTask.title}</strong> — do only this single move.
              </p>

              <div className="action-row wrap">
                <button
                  type="button"
                  className="success-btn"
                  onClick={handleComplete}
                  disabled={completing || loading}
                >
                  {completing ? "Saving..." : "I Completed This Step ✓"}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={onShrinkTask}
                  disabled={loading || completing}
                >
                  {loading ? "Shrinking..." : "Too Hard? Make Smaller"}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowInlineTimer((s) => !s)}
                >
                  {showInlineTimer ? "Hide Timer" : "⏱ Open Timer"}
                </button>
              </div>

              {showInlineTimer && (
                <div className="divider-pad">
                  <PomodoroTimer
                    defaultLabel={activeTask.physicalAction}
                    defaultPreset="sprint"
                    frameworkId={fw?.id || "pomodoro"}
                    sessionId={session.id}
                    onCompleteBlock={onLogFocusBlock}
                  />
                </div>
              )}

              <div className="step-list compact-steps">
                {tasks.map((t) => (
                  <div key={t.id} className={`step-row ${t.status.toLowerCase()}`}>
                    <span className="step-dot">
                      {t.status === "COMPLETED" ? "✓" : t.stepOrder}
                    </span>
                    <div>
                      <strong>{t.title}</strong>
                    </div>
                    <span className="badge subtle">{t.status}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="center" style={{ padding: "1.5rem 0" }}>
              <h2>All steps completed!</h2>
              <button type="button" className="primary-btn" onClick={() => setStage("wrap")}>
                Go to Reflection & Wins →
              </button>
            </div>
          )}

          <div className="stage-footer">
            <button type="button" className="secondary-btn" onClick={() => setStage("tool")}>
              ← Back to Tool
            </button>
            <button type="button" className="secondary-btn" onClick={() => setStage("wrap")}>
              Skip to Wrap-Up →
            </button>
          </div>
        </section>
      )}

      {/* STAGE 4: Reflect, Celebrate & Resolve Parked Worries */}
      {stage === "wrap" && (
        <section className="card stage-panel celebration-card page-enter">
          <div>
            <div className="step-eyebrow">Stage 4 • Close the Loop</div>
            <h2>
              {allDone
                ? "Round won — procrastination broken!"
                : "Wrap up & capture what worked"}
            </h2>
          </div>

          <p className="muted">
            Problem addressed: <strong>{session.coreFocus}</strong> ({completedCount}/
            {tasks.length} steps completed)
          </p>

          <textarea
            rows={3}
            placeholder="One line takeaway: what made starting easier this time?"
            value={reflection}
            onChange={(e) => {
              setReflectionSaved(false);
              setReflection(e.target.value);
            }}
          />

          <div className="action-row wrap">
            <button
              type="button"
              className="success-btn"
              onClick={async () => {
                await onSaveReflection(reflection);
                setReflectionSaved(true);
              }}
            >
              {reflectionSaved ? "Reflection Saved ✓" : "Save Reflection"}
            </button>
            <button type="button" className="primary-btn" onClick={onNewCheckIn}>
              Start New Problem →
            </button>
          </div>

          {session.parkedWorries?.length > 0 && (
            <div className="divider-pad">
              <h3>Parked Worries (Resolve or keep for later)</h3>
              <ul className="worry-list">
                {session.parkedWorries.map((w) => (
                  <li key={w.id} className="worry-item">
                    <span>{w.thought}</span>
                    <button
                      type="button"
                      className="resolve-btn"
                      onClick={() => onResolveWorry(w.id)}
                    >
                      Resolve
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="stage-footer">
            <button type="button" className="secondary-btn" onClick={() => setStage("steps")}>
              ← Back to Steps
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
