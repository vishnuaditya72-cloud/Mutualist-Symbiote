import { useEffect, useMemo } from "react";
import { ANIME_THEME_MAP, ANIME_THEMES, detectThemeFromContext } from "../data/animeThemes.js";

/**
 * Dynamically evolves ALL CSS custom properties (colors, dual gradients,
 * anime patterns, glow aura) on :root based on prompt/blocker/framework
 * + self-improving local affinity scoring — ZERO API calls!
 */
export function useAnimeTheme({
  lockedThemeId = "auto",
  text = "",
  blocker = "",
  frameworkId = "",
  view = "",
  affinity = {},
}) {
  const activeId = useMemo(() => {
    if (lockedThemeId && lockedThemeId !== "auto" && ANIME_THEME_MAP.has(lockedThemeId)) {
      return lockedThemeId;
    }
    return detectThemeFromContext({ text, blocker, frameworkId, view, affinity });
  }, [lockedThemeId, text, blocker, frameworkId, view, affinity]);

  const theme = ANIME_THEME_MAP.get(activeId) || ANIME_THEMES[0];

  useEffect(() => {
    const root = document.documentElement;
    for (const [key, value] of Object.entries(theme.vars)) {
      root.style.setProperty(key, value);
    }
    root.dataset.animeTheme = theme.id;
  }, [theme]);

  return theme;
}
