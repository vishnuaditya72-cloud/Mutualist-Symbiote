import { useState, useCallback } from "react";
import { ANIME_THEMES, THEME_SERIES, getEvolutionStage } from "../data/animeThemes.js";
import { ElementalCanvas } from "./ElementalCanvas.jsx";

/**
 * Adaptive AnimeStage:
 * - variant="hero": Full cinematic anime banner (used on Home / Check-In only)
 * - variant="strip": Sleek compact 1-line ribbon so inner pages stay focused & uncluttered
 */
export function AnimeStage({
  theme,
  lockedThemeId,
  affinity = {},
  onSelectTheme,
  promptLength = 0,
  peaceScore = 20,
  wins = 0,
  variant = "strip",
  drawerOpenExternal,
  onToggleDrawerExternal,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [seriesFilter, setSeriesFilter] = useState("All 18 Types");
  const [burstKey, setBurstKey] = useState(0);

  const drawerOpen =
    typeof drawerOpenExternal === "boolean" ? drawerOpenExternal : internalOpen;
  const toggleDrawer = useCallback(() => {
    if (onToggleDrawerExternal) onToggleDrawerExternal();
    else setInternalOpen((o) => !o);
  }, [onToggleDrawerExternal]);

  const evo = getEvolutionStage({ promptLength, peaceScore, wins });
  const triggerBurst = useCallback(() => setBurstKey((k) => k + 1), []);
  const topThemeId = Object.entries(affinity).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const visibleThemes = ANIME_THEMES.filter(
    (t) => seriesFilter === "All 18 Types" || t.series === seriesFilter
  );

  const themeDrawer = drawerOpen && (
    <div className="hero-drawer">
      <div className="row-between wrap" style={{ marginBottom: "0.7rem" }}>
        <div className="chip-row">
          <button
            type="button"
            className={`hero-filter ${lockedThemeId === "auto" ? "active" : ""}`}
            onClick={() => onSelectTheme("auto")}
          >
            ✨ Auto-Evolve
          </button>
          {THEME_SERIES.map((s) => (
            <button
              key={s}
              type="button"
              className={`hero-filter ${seriesFilter === s ? "active" : ""}`}
              onClick={() => setSeriesFilter(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <button type="button" className="hero-filter" onClick={toggleDrawer}>
          Close ×
        </button>
      </div>

      <div className="type-grid">
        {visibleThemes.map((t) => {
          const isSelected =
            lockedThemeId === t.id || (lockedThemeId === "auto" && theme.id === t.id);
          const score = affinity[t.id] || 0;
          return (
            <button
              key={t.id}
              type="button"
              className={`type-tile ${isSelected ? "selected" : ""}`}
              style={{ "--tile-a": t.swatchA, "--tile-b": t.swatchB }}
              onClick={() => {
                onSelectTheme(t.id);
                triggerBurst();
              }}
            >
              <span
                className="type-tile-icon"
                style={{ background: `linear-gradient(135deg, ${t.swatchA}, ${t.swatchB})` }}
              >
                {t.icon}
              </span>
              <span className="type-tile-info">
                <strong>{t.name}</strong>
                <span className="type-tile-sub">
                  {t.patternName}
                  {score >= 1 ? ` • Lv.${score}` : ""}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (variant === "strip") {
    return (
      <section
        className="anime-strip"
        style={{ "--swatch-a": theme.swatchA, "--swatch-b": theme.swatchB }}
      >
        <div className="strip-row">
          <div className="badge-group">
            <span
              className="type-pill compact"
              style={{ background: `linear-gradient(135deg, ${theme.swatchA}, ${theme.swatchB})` }}
            >
              {theme.icon} {theme.name}
            </span>
            <span className="hero-chip">{evo.label}</span>
          </div>
          <div className="action-row wrap">
            <button type="button" className="hero-btn glass compact" onClick={toggleDrawer}>
              {drawerOpen ? "Close Styles ▲" : "18 Elemental Styles ▼"}
            </button>
          </div>
        </div>
        {themeDrawer}
      </section>
    );
  }

  return (
    <section
      className="anime-hero compact-hero"
      style={{ "--swatch-a": theme.swatchA, "--swatch-b": theme.swatchB }}
    >
      <img
        key={theme.id}
        src={theme.art}
        alt={`${theme.name} elemental anime artwork`}
        className="hero-art"
        style={{ filter: theme.artFilter }}
      />
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-pattern" aria-hidden="true" />
      <ElementalCanvas
        particleType={theme.particleType}
        colorA={theme.swatchA}
        colorB={theme.swatchB}
        burstKey={burstKey}
      />

      <div className="hero-content compact-content">
        <div className="hero-top-row">
          <div className="badge-group">
            <span
              className="type-pill"
              style={{ background: `linear-gradient(135deg, ${theme.swatchA}, ${theme.swatchB})` }}
            >
              {theme.icon} {theme.name} Type
            </span>
            <span className="hero-chip">
              {lockedThemeId === "auto" ? "✨ Auto-Evolving" : "🔒 Locked"}
            </span>
            {topThemeId === theme.id && (affinity[theme.id] || 0) >= 2 && (
              <span className="hero-chip boost">★ Power Boosted</span>
            )}
          </div>
          <span className="hero-caption">{theme.caption}</span>
        </div>

        <div className="hero-bottom-row">
          <div className="hero-evo" style={{ flex: 1 }}>
            <div className="hero-evo-meta">
              <span>{evo.label}</span>
              <span>{evo.power}% Power</span>
            </div>
            <div className="hero-evo-track">
              <div
                className="hero-evo-fill"
                style={{
                  width: `${evo.power}%`,
                  background: `linear-gradient(90deg, ${theme.swatchA}, ${theme.swatchB})`,
                }}
              />
            </div>
          </div>

          <div className="action-row wrap">
            <button
              type="button"
              className="hero-btn primary compact"
              onClick={triggerBurst}
              style={{ background: `linear-gradient(135deg, ${theme.swatchA}, ${theme.swatchB})` }}
            >
              ⚡ Charge
            </button>
            <button type="button" className="hero-btn glass compact" onClick={toggleDrawer}>
              {drawerOpen ? "Hide 18 Types ▲" : "18 Types ▼"}
            </button>
          </div>
        </div>
      </div>

      {themeDrawer}
    </section>
  );
}
