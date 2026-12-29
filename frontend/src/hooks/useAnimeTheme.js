import { useEffect, useMemo } from "react";
import {
  ANIME_THEME_MAP,
  ANIME_THEMES,
  detectThemeFromContext,
  resolveThemeId,
} from "../data/animeThemes.js";

/**
 * Smoothly shifts all CSS custom properties across the screen like an octopus
 * adapting to the user's current mood, text, view, or active strategy.
 * Zero API calls required.
 */
export function useAnimeTheme({
  lockedThemeId = "auto",
  text = "",
  blocker = "",
  frameworkId = "",
  view = "",
  affinity = {},
}) {
  const normalizedLock = resolveThemeId(lockedThemeId);

  const activeId = useMemo(() => {
    if (normalizedLock !== "auto" && ANIME_THEME_MAP.has(normalizedLock)) {
      return normalizedLock;
    }
    return detectThemeFromContext({ text, blocker, frameworkId, view, affinity });
  }, [normalizedLock, text, blocker, frameworkId, view, affinity]);

  const theme = ANIME_THEME_MAP.get(activeId) || ANIME_THEMES[0];

  useEffect(() => {
    const root = document.documentElement;
    for (const [key, value] of Object.entries(theme.vars)) {
      root.style.setProperty(key, value);
    }
    root.dataset.animeTheme = theme.id;
    root.dataset.moodTheme = theme.id;
  }, [theme]);

  return theme;
}
