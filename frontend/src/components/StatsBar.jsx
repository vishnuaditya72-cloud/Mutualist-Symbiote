import { useState, useEffect, useRef, useCallback } from "react";
import { useCountUp } from "../hooks/useCountUp.js";

function AnimatedStatCard({
  icon,
  label,
  value,
  suffix = "",
  hint,
  emptyHint,
  accent,
  delayMs = 0,
  loading,
  isStreak = false,
  onClick,
}) {
  const animated = useCountUp(loading ? 0 : value);
  const [pulsing, setPulsing] = useState(false);
  const prevValueRef = useRef(value);
  const pulseTimerRef = useRef(null);

  useEffect(() => {
    if (value > prevValueRef.current) {
      setPulsing(true);
      clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = setTimeout(() => setPulsing(false), 750);
    }
    prevValueRef.current = value;
  }, [value]);

  useEffect(() => () => clearTimeout(pulseTimerRef.current), []);

  const isZero = !loading && value === 0;

  return (
    <button
      type="button"
      className={`card kpi-card interactive-kpi ${accent} ${pulsing ? "kpi-pop" : ""} ${
        isZero ? "kpi-empty" : "kpi-active"
      }`}
      style={{ animationDelay: `${delayMs}ms` }}
      onClick={onClick}
      title={hint}
    >
      <div className="kpi-top">
        <span
          className={`kpi-icon ${isStreak && value > 0 ? "flame-live" : ""}`}
          aria-hidden="true"
        >
          {icon}
        </span>
        <span className="kpi-arrow" aria-hidden="true">
          →
        </span>
      </div>

      {loading ? (
        <div className="kpi-skeleton" aria-label="Loading" />
      ) : (
        <div className="kpi-value">
          {animated}
          <span className="kpi-suffix">{suffix}</span>
        </div>
      )}

      <div className="kpi-label">{label}</div>
      <div className="kpi-hint">{isZero ? emptyHint : hint}</div>
    </button>
  );
}

export function StatsBar({
  stats = {},
  loading = false,
  lastSynced = null,
  onRefresh,
  onSelectStat,
}) {
  const [activeNote, setActiveNote] = useState("");

  const cards = [
    {
      id: "wins",
      icon: "🏆",
      label: "Logged Wins",
      value: stats.totalWins ?? 0,
      accent: "accent-amber",
      hint: "View Evidence Locker",
      emptyHint: "Finish 1 tiny step →",
    },
    {
      id: "journeys",
      icon: "🧭",
      label: "Completed Journeys",
      value: stats.completedJourneys ?? 0,
      accent: "accent-green",
      hint: "View Past Journeys",
      emptyHint: "Pick 1 of 15 paths →",
    },
    {
      id: "sprints",
      icon: "⏱",
      label: "Focus Sprints",
      value: stats.pomodorosCompleted ?? 0,
      accent: "accent-terra",
      hint: "Open Pomodoro Studio",
      emptyHint: "Start a sprint →",
    },
    {
      id: "minutes",
      icon: "🌊",
      label: "Total Focus Time",
      value: stats.totalFocusMinutes ?? 0,
      suffix: "m",
      accent: "accent-blue",
      hint: "Add focus minutes",
      emptyHint: "Try 5 calm mins →",
    },
    {
      id: "streak",
      icon: "🔥",
      label: "Active Streak",
      value: stats.streakDays ?? 0,
      suffix: "d",
      accent: "accent-rose",
      hint: "Keep momentum peaceful",
      emptyHint: "Start day 1 today →",
      isStreak: true,
    },
  ];

  const handleCardClick = useCallback(
    (card) => {
      setActiveNote(
        card.value > 0
          ? `${card.label}: ${card.value}${card.suffix || ""} — opening ${card.hint}`
          : `Ready to light up ${card.label}!`
      );
      if (onSelectStat) onSelectStat(card.id);
    },
    [onSelectStat]
  );

  return (
    <section className="stats-section" aria-label="Live productivity progress">
      <div className="stats-header">
        <div>
          <span className="step-eyebrow">Live Progress</span>
          {lastSynced && (
            <span className="muted small" style={{ marginLeft: "0.5rem" }}>
              Synced {lastSynced}
            </span>
          )}
        </div>
        {onRefresh && (
          <button
            type="button"
            className="refresh-btn"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? "Syncing..." : "↻ Refresh"}
          </button>
        )}
      </div>

      <div className="kpi-grid live-kpi-grid">
        {cards.map((card, idx) => (
          <AnimatedStatCard
            key={card.id}
            {...card}
            delayMs={idx * 70}
            loading={loading}
            onClick={() => handleCardClick(card)}
          />
        ))}
      </div>

      {activeNote && <p className="stats-note muted small">{activeNote}</p>}
    </section>
  );
}
