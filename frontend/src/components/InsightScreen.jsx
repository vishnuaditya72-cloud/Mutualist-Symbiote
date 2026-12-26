import { pickEvergreenTruth } from "../data/evergreenTruths.js";
import { CalmBreathWidget } from "./CalmBreathWidget.jsx";

/**
 * Serene, human-centered pause screen shown right after the user shares their problem.
 * One calm focal point: their understood problem, one timeless evergreen truth,
 * a grounded reset, and one clear path forward.
 */
export function InsightScreen({
  session,
  grounding,
  profileName = "",
  onBreathRound,
  onContinueToPaths,
  onBack,
}) {
  const fallbackTruth = pickEvergreenTruth({
    detectedState: session?.detectedState,
    selectedBlocker: session?.selectedBlocker,
    seedText: session?.brainDump || session?.coreFocus,
  });

  const truthText = session?.evergreenTruth || fallbackTruth.text;
  const truthTitle = session?.evergreenTruth ? "A Timeless Truth for This Moment" : fallbackTruth.title;

  if (session?.safetyTriggered) {
    return (
      <section className="card serene-card safety-card page-enter">
        <div className="step-eyebrow">Please Take Care of Yourself First</div>
        <h2>Pause Productivity Today</h2>
        <p className="serene-body">{session.emotionalReset}</p>
        <div className="grounding">
          {grounding || session.groundingExercise}
        </div>
        <div className="stage-footer">
          <button type="button" className="secondary-btn" onClick={onBack}>
            ← Go Back
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card serene-card page-enter">
      <div className="step-eyebrow">
        {profileName ? `For You, ${profileName}` : "A Quiet Pause Before Acting"}
      </div>

      {/* Evergreen, Timeless Universal Truth */}
      <blockquote className="evergreen-quote">
        <span className="evergreen-label">{truthTitle}</span>
        <p>{truthText}</p>
      </blockquote>

      {/* Simple Problem Understanding */}
      <div className="insight-focus-box">
        <span className="muted small">What we'll simplify together</span>
        <h2>{session.coreFocus}</h2>
        <p className="muted" style={{ margin: "0.35rem 0 0" }}>
          {session.emotionalReset}
        </p>
      </div>

      <div className="grounding">
        <strong>One calm anchor:</strong> {grounding || session.groundingExercise}
      </div>

      <div className="divider-pad">
        <CalmBreathWidget compact onCompleteRound={onBreathRound} />
      </div>

      <div className="stage-footer">
        <button type="button" className="secondary-btn" onClick={onBack}>
          ← Edit Problem
        </button>
        <button type="button" className="primary-btn" onClick={onContinueToPaths}>
          Choose My Best Path →
        </button>
      </div>
    </section>
  );
}
