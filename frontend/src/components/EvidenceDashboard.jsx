import { useEffect, useRef } from "react";
import { FRAMEWORK_MAP } from "../data/frameworks.js";
import { StatsBar } from "./StatsBar.jsx";
import { StrategyIcon } from "./StrategyIcon.jsx";

export function EvidenceDashboard({
  evidence,
  statsLoading,
  lastSynced,
  focusSection,
  onClearFocusSection,
  onRefreshStats,
  onSelectStat,
  onResolveWorry,
  onResumeSession,
}) {
  const winsRef = useRef(null);
  const journeysRef = useRef(null);

  useEffect(() => {
    if (!focusSection) return;
    const targetRef = focusSection === "journeys" ? journeysRef : winsRef;
    targetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const t = setTimeout(() => {
      if (onClearFocusSection) onClearFocusSection();
    }, 1500);
    return () => clearTimeout(t);
  }, [focusSection, onClearFocusSection]);

  const stats = evidence.stats || {
    totalWins: evidence.wins?.length || 0,
    totalFocusMinutes: 0,
    pomodorosCompleted: 0,
    completedJourneys: 0,
    streakDays: 0,
  };

  return (
    <div className="stack">
      <StatsBar
        stats={stats}
        loading={statsLoading}
        lastSynced={lastSynced}
        onRefresh={onRefreshStats}
        onSelectStat={onSelectStat}
      />

      {/* Recent Journeys */}
      <div
        ref={journeysRef}
        className={`card ${focusSection === "journeys" ? "section-highlight" : ""}`}
      >
        <h2 className="eyebrow-with-icon">
          <img src="/gifs/strategies/values_compass.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
          <span>Recent Productivity Journeys</span>
        </h2>
        {!evidence.recentSessions?.length ? (
          <p className="muted">Start a check-in or pick one of the 15 paths to begin.</p>
        ) : (
          <div className="session-list">
            {evidence.recentSessions.map((s) => {
              const fw = FRAMEWORK_MAP.get(s.selectedFramework);
              const done = s.tasks?.filter((t) => t.status === "COMPLETED").length || 0;
              const total = s.tasks?.length || 0;
              return (
                <div key={s.id} className="session-row">
                  <div>
                    <div className="badge-group">
                      <span className="badge badge-with-icon">
                        {fw ? (
                          <>
                            <StrategyIcon fw={fw} size="sm" />
                            <span>{fw.name}</span>
                          </>
                        ) : (
                          "Unchosen Path"
                        )}
                      </span>
                      <span className="badge subtle">
                        {s.journeyStage} • {done}/{total} steps
                      </span>
                    </div>
                    <strong>{s.coreFocus || s.selectedBlocker}</strong>
                    {s.reflection && (
                      <div className="muted small">Reflection: "{s.reflection}"</div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onResumeSession(s.id)}
                  >
                    {s.journeyStage === "completed" ? "View" : "Resume →"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Evidence Locker */}
      <div
        ref={winsRef}
        className={`card ${focusSection === "wins" ? "section-highlight" : ""}`}
      >
        <h2 className="eyebrow-with-icon">
          <img src="/gifs/strategies/non_zero_day.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
          <span>Evidence Locker (Proof You Take Action)</span>
        </h2>
        {!evidence.wins?.length ? (
          <p className="muted">
            Complete your first micro-step or Pomodoro sprint to build proof.
          </p>
        ) : (
          <ul className="worry-list">
            {evidence.wins.map((w) => {
              const fw = w.framework ? FRAMEWORK_MAP.get(w.framework) : null;
              return (
                <li key={w.id} className="worry-item">
                  <span>
                    <strong>{w.actionTaken}</strong>{" "}
                    <span className="muted small">
                      (overcame {(w.blocker || "friction").replace(/_/g, " ")})
                    </span>
                  </span>
                  {fw && <span className="badge subtle">{fw.name}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Worry Parking Lot */}
      <div className="card subtle-card">
        <h2 className="eyebrow-with-icon">
          <img src="/gifs/strategies/worry_time.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
          <span>Worry Parking Lot</span>
        </h2>
        {!evidence.worries?.length ? (
          <p className="muted">No unresolved parked thoughts.</p>
        ) : (
          <ul className="worry-list">
            {evidence.worries.map((w) => (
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
        )}
      </div>
    </div>
  );
}
