import { PomodoroTimer } from "./PomodoroTimer.jsx";

export function PomodoroStudioPage({ summary, onCompleteBlock }) {
  return (
    <div className="stack">
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-value">{summary.todayCount ?? 0}</div>
          <div className="muted small">Pomodoros Today</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-value">{summary.todayMinutes ?? 0}m</div>
          <div className="muted small">Focused Minutes Today</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-value">{summary.totalCount ?? 0}</div>
          <div className="muted small">All-Time Sprints</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-value">{summary.totalMinutes ?? 0}m</div>
          <div className="muted small">All-Time Focus Time</div>
        </div>
      </div>

      <div className="card">
        <div>
          <div className="step-eyebrow eyebrow-with-icon">
            <img src="/gifs/strategies/pomodoro.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
            <span>Dedicated Focus Arena</span>
          </div>
          <h2>Pomodoro & Deep Work Studio</h2>
          <p className="muted">
            Choose classic 25/5, quick 15/3, deep 50/10, or 90-minute Flowtime waves.
            Completed focus sprints are logged automatically to your Evidence Locker.
          </p>
        </div>
        <PomodoroTimer
          defaultLabel="Deep Focus Session"
          frameworkId="pomodoro"
          onCompleteBlock={onCompleteBlock}
        />
      </div>

      <div className="card subtle-card">
        <h3 className="eyebrow-with-icon">
          <img src="/gifs/strategies/flowtime.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
          <span>Recent Focus Sprints</span>
        </h3>
        {!summary.recentBlocks?.length ? (
          <p className="muted">Complete your first sprint to build your focus history.</p>
        ) : (
          <ul className="worry-list">
            {summary.recentBlocks.map((b) => (
              <li key={b.id} className="worry-item">
                <span>
                  <strong>{b.label}</strong>{" "}
                  <span className="muted small">({b.durationMinutes} min)</span>
                </span>
                <span className="badge subtle">
                  {new Date(b.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
