import { useEffect } from "react";

const GUIDE_STEPS = [
  {
    num: "1",
    gif: "/gifs/strategies/grounding_54321.gif",
    title: "Unload what's stuck",
    text: "Type or speak freely on the Start screen. No need to organize — we'll help you calm down and pick one tiny next step.",
  },
  {
    num: "2",
    gif: "/gifs/strategies/values_compass.gif",
    title: "Choose your path",
    text: "Get Top 3 AI matches, or tap Browse all 25 paths (explore) to pick manually. Drag category chips to reorder them your way.",
  },
  {
    num: "3",
    gif: "/gifs/strategies/flowtime.gif",
    title: "Use Voice anywhere",
    text: "Tap Voice (top right) for Voice → Text, Voice → Voice, or hands-free Autonomous mode — it saves notes, checks progress, and chats.",
  },
  {
    num: "4",
    gif: "/gifs/strategies/self_compassion.gif",
    title: "Watch the mood adapt",
    text: "The screen softly shifts between 6 calming color palettes to match your mind and strategy. Tap Mood anytime to pick one manually.",
  },
];

const QUICK_TIPS = [
  "“Start check-in I can’t focus”",
  "“Save note finish slides”",
  "“How is my progress?”",
];

export function QuickGuideModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="guide-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="guide-card">
        <div className="guide-head">
          <div>
            <div className="guide-eyebrow-row">
              <span className="step-eyebrow" style={{ margin: 0 }}>
                Quick Start
              </span>
              <span className="guide-time-pill">~45 sec read</span>
            </div>
            <h2 id="quick-guide-title" className="guide-title">
              Welcome — here’s how it works
            </h2>
          </div>
          <button
            type="button"
            className="guide-close-btn"
            onClick={onClose}
            aria-label="Close quick guide"
          >
            ×
          </button>
        </div>

        <ol className="guide-steps">
          {GUIDE_STEPS.map((step) => (
            <li key={step.num} className="guide-step">
              <img
                src={step.gif}
                alt=""
                aria-hidden="true"
                className="guide-step-gif"
              />
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="guide-voice-strip">
          <span className="guide-voice-label">Try saying in Voice mode:</span>
          <div className="guide-chip-row">
            {QUICK_TIPS.map((tip) => (
              <span key={tip} className="guide-tip-pill">
                {tip}
              </span>
            ))}
          </div>
        </div>

        <div className="guide-footer">
          <span className="muted small">
            Re-open anytime from <strong>Tools → 1-Min Guide</strong>
          </span>
          <button type="button" className="primary-btn guide-cta" onClick={onClose}>
            Got it, let’s start →
          </button>
        </div>
      </div>
    </div>
  );
}
