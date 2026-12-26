import { useState, useEffect, useCallback } from "react";

const PHASES = [
  { id: "inhale", label: "Breathe In", seconds: 4, guide: "Softly through your nose" },
  { id: "hold", label: "Hold Gently", seconds: 4, guide: "Drop your shoulders" },
  { id: "exhale", label: "Breathe Out", seconds: 6, guide: "Slowly let the rush leave" },
];

export function CalmBreathWidget({ onCompleteRound, compact = false }) {
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(PHASES[0].seconds);
  const [roundsCompleted, setRoundsCompleted] = useState(0);
  const [pendingRoundFinish, setPendingRoundFinish] = useState(false);

  const phase = PHASES[phaseIdx];

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => {
      if (secondsLeft > 1) {
        setSecondsLeft((s) => s - 1);
      } else {
        const nextIdx = (phaseIdx + 1) % PHASES.length;
        setPhaseIdx(nextIdx);
        setSecondsLeft(PHASES[nextIdx].seconds);
        if (nextIdx === 0) {
          setPendingRoundFinish(true);
        }
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [running, secondsLeft, phaseIdx]);

  useEffect(() => {
    if (!pendingRoundFinish) return;
    setPendingRoundFinish(false);
    setRoundsCompleted((r) => r + 1);
    if (onCompleteRound) onCompleteRound();
  }, [pendingRoundFinish, onCompleteRound]);

  const toggle = useCallback(() => {
    if (!running) {
      setPhaseIdx(0);
      setSecondsLeft(PHASES[0].seconds);
    }
    setRunning((r) => !r);
  }, [running]);

  return (
    <div className={`breath-widget ${compact ? "compact" : ""}`}>
      <div className={`breath-orb ${running ? phase.id : "idle"}`}>
        <span>{running ? secondsLeft : "☮"}</span>
      </div>
      <div className="breath-copy">
        <strong>{running ? phase.label : "Calm Reset (4-4-6 Breath)"}</strong>
        <p className="muted small">
          {running
            ? phase.guide
            : "Lower overwhelm in 14 seconds so you can stay peacefully with your task."}
        </p>
        <div className="action-row wrap">
          <button type="button" className="secondary-btn" onClick={toggle}>
            {running ? "Pause Breath" : "Start Calm Breath"}
          </button>
          {roundsCompleted > 0 && (
            <span className="badge rec-badge">
              {roundsCompleted} calm {roundsCompleted === 1 ? "round" : "rounds"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
