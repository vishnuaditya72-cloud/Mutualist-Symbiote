import { useState, useRef, useEffect } from "react";
import { ANIME_THEMES, resolveThemeId } from "../data/animeThemes.js";

const MOOD_GIFS = {
  calm: "/gifs/strategies/grounding_54321.gif",
  focus: "/gifs/strategies/flowtime.gif",
  momentum: "/gifs/strategies/two_minute_rule.gif",
  clarity: "/gifs/strategies/time_blocking.gif",
  reflect: "/gifs/strategies/self_compassion.gif",
  restore: "/gifs/strategies/non_zero_day.gif",
};

/**
 * Quiet Adaptive Mood Ribbon (replaces heavy anime hero banner & canvas particles).
 * Shows the live color-psychology palette adapting to the user's mood/strategy,
 * with a calm, compact dropdown of 6 color swatches + Auto mode.
 */
export function AnimeStage({
  theme,
  lockedThemeId,
  onSelectTheme,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const normalizedLock = resolveThemeId(lockedThemeId);
  const isAuto = normalizedLock === "auto";

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="mood-bar-wrap" ref={wrapRef}>
      <div className="mood-bar" role="region" aria-label="Adaptive mood theme">
        <div className="mood-status">
          <img
            src={MOOD_GIFS[theme.id] || MOOD_GIFS.calm}
            alt=""
            aria-hidden="true"
            className="mood-active-gif"
          />
          <span className="mood-name">{theme.name}</span>
          <span className="mood-sep" aria-hidden="true">·</span>
          <span className="mood-reason">
            {isAuto ? `${theme.moodLabel} (auto)` : theme.moodLabel}
          </span>
        </div>

        <button
          type="button"
          className={`mood-toggle-btn ${open ? "open" : ""}`}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="mood-mini-dots" aria-hidden="true">
            {ANIME_THEMES.slice(0, 4).map((t) => (
              <span
                key={t.id}
                style={{ background: t.swatchA }}
              />
            ))}
          </span>
          <span>Mood</span>
        </button>
      </div>

      {open && (
        <div className="mood-popover" role="dialog" aria-label="Choose mood color palette">
          <div className="mood-popover-head">
            <p className="mood-popover-title">Screen adapts to your mind</p>
            <button
              type="button"
              className={`mood-auto-pill ${isAuto ? "active" : ""}`}
              onClick={() => {
                onSelectTheme("auto");
                setOpen(false);
              }}
            >
              Auto
            </button>
          </div>

          <div className="mood-swatch-grid">
            {ANIME_THEMES.map((t) => {
              const selected = !isAuto ? normalizedLock === t.id : theme.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`mood-swatch-card ${selected ? "selected" : ""}`}
                  style={{ "--sw-a": t.swatchA, "--sw-b": t.swatchB }}
                  onClick={() => {
                    onSelectTheme(t.id);
                    setOpen(false);
                  }}
                >
                  <img
                    src={MOOD_GIFS[t.id] || MOOD_GIFS.calm}
                    alt=""
                    aria-hidden="true"
                    className="mood-swatch-gif"
                  />
                  <span className="mood-swatch-text">
                    <strong>{t.name}</strong>
                    <span>{t.moodLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mood-psychology-note">{theme.psychology}</p>
        </div>
      )}
    </div>
  );
}
