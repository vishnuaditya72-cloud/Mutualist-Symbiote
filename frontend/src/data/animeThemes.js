export const THEME_SERIES = ["All Moods"];

/**
 * 6 Human-Eye & Color-Psychology Adaptive Palettes ("Octopus" Theme System).
 *
 * Each palette uses soft, low-glare daylight-to-dusk surfaces with carefully
 * balanced ink contrast and gentle dual-orb atmospheric washes so the entire
 * screen smoothly shifts with the user's mood and active strategy — calming
 * overstimulation and keeping the product itself as the hero.
 * ZERO API calls required.
 */
export const ANIME_THEMES = [
  {
    id: "calm",
    name: "Calm Water",
    shortName: "Calm",
    series: "All Moods",
    icon: "○",
    moodLabel: "Unwind & breathe",
    vibe: "Soft cerulean-teal lowers mental noise when you feel overwhelmed.",
    psychology: "Cool blue-teal slows visual tension and opens breathing room.",
    patternName: "Still Water",
    keywords: [
      "overwhelm",
      "stress",
      "anxious",
      "anxiety",
      "breathe",
      "peace",
      "calm",
      "panic",
      "chaos",
      "noise",
      "relax",
      "quiet",
      "ground",
      "reset",
      "gentle",
    ],
    swatchA: "#1f7a8c",
    swatchB: "#56a3a6",
    vars: {
      "--bg": "#eef5f7",
      "--orb-1": "rgba(63, 152, 168, 0.22)",
      "--orb-2": "rgba(122, 196, 189, 0.20)",
      "--orb-3": "rgba(176, 212, 226, 0.24)",
      "--bg-grad":
        "radial-gradient(circle at 12% 10%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 88% 18%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 52% 92%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #e7f1f4 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 255, 255, 0.88)",
      "--surface-solid": "#ffffff",
      "--surface-subtle": "#e8f2f4",
      "--border": "rgba(31, 122, 140, 0.16)",
      "--border-strong": "rgba(31, 122, 140, 0.28)",
      "--text": "#152c36",
      "--text-on-bg": "#152c36",
      "--muted": "#4b6672",
      "--accent": "#1f7a8c",
      "--accent2": "#4b9ea6",
      "--accent-dark": "#155966",
      "--accent-soft": "#dff0f3",
      "--glow": "rgba(31, 122, 140, 0.22)",
      "--success": "#247a63",
      "--shadow": "0 10px 30px rgba(21, 44, 54, 0.06)",
    },
  },
  {
    id: "focus",
    name: "Deep Horizon",
    shortName: "Focus",
    series: "All Moods",
    icon: "◉",
    moodLabel: "Sustained attention",
    vibe: "Muted indigo-cobalt steadies focus for deep sprints without eye glare.",
    psychology: "Soft indigo filters visual clutter and anchors sustained attention.",
    patternName: "Deep Focus",
    keywords: [
      "focus",
      "sprint",
      "pomodoro",
      "deep",
      "phone",
      "scroll",
      "distract",
      "youtube",
      "social",
      "code",
      "api",
      "build",
      "work",
      "flow",
      "timer",
      "concentrate",
      "lock",
    ],
    swatchA: "#3d5a9e",
    swatchB: "#6a82c1",
    vars: {
      "--bg": "#eef1f8",
      "--orb-1": "rgba(69, 98, 171, 0.20)",
      "--orb-2": "rgba(126, 152, 212, 0.20)",
      "--orb-3": "rgba(170, 189, 228, 0.22)",
      "--bg-grad":
        "radial-gradient(circle at 14% 12%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 86% 20%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 50% 90%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #e7ecf6 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 255, 255, 0.89)",
      "--surface-solid": "#ffffff",
      "--surface-subtle": "#eaeff8",
      "--border": "rgba(61, 90, 158, 0.16)",
      "--border-strong": "rgba(61, 90, 158, 0.28)",
      "--text": "#18223d",
      "--text-on-bg": "#18223d",
      "--muted": "#4f5d7d",
      "--accent": "#3d5a9e",
      "--accent2": "#617fc0",
      "--accent-dark": "#2b4278",
      "--accent-soft": "#e3eaf7",
      "--glow": "rgba(61, 90, 158, 0.22)",
      "--success": "#247a6a",
      "--shadow": "0 10px 30px rgba(24, 34, 61, 0.06)",
    },
  },
  {
    id: "momentum",
    name: "Warm Sunrise",
    shortName: "Start",
    series: "All Moods",
    icon: "◐",
    moodLabel: "Gentle momentum",
    vibe: "Grounded terracotta & soft apricot spark action without urgency stress.",
    psychology: "Warm muted amber invites motion while staying softer than harsh red.",
    patternName: "Warm Start",
    keywords: [
      "start",
      "begin",
      "deadline",
      "urgent",
      "now",
      "fast",
      "late",
      "launch",
      "hurry",
      "today",
      "hard",
      "frog",
      "tough",
      "push",
      "procrastinat",
      "draft",
      "first",
    ],
    swatchA: "#b3542d",
    swatchB: "#d68d52",
    vars: {
      "--bg": "#f9f1ea",
      "--orb-1": "rgba(216, 128, 79, 0.22)",
      "--orb-2": "rgba(235, 178, 122, 0.22)",
      "--orb-3": "rgba(228, 175, 154, 0.20)",
      "--bg-grad":
        "radial-gradient(circle at 14% 12%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 86% 18%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 50% 90%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #f5ebe1 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 253, 250, 0.90)",
      "--surface-solid": "#fffdfb",
      "--surface-subtle": "#f4eae0",
      "--border": "rgba(179, 84, 45, 0.17)",
      "--border-strong": "rgba(179, 84, 45, 0.30)",
      "--text": "#2e2019",
      "--text-on-bg": "#2e2019",
      "--muted": "#6f5648",
      "--accent": "#b3542d",
      "--accent2": "#d48a4f",
      "--accent-dark": "#8a3c1d",
      "--accent-soft": "#f7e6d7",
      "--glow": "rgba(179, 84, 45, 0.21)",
      "--success": "#2e7a5a",
      "--shadow": "0 10px 30px rgba(46, 32, 25, 0.06)",
    },
  },
  {
    id: "clarity",
    name: "Sage Meadow",
    shortName: "Clarity",
    series: "All Moods",
    icon: "◌",
    moodLabel: "Order & planning",
    vibe: "Restful sage-emerald restores mental balance for planning and study.",
    psychology: "Green sits at the human eye's comfort peak for effortless clarity.",
    patternName: "Clear Plan",
    keywords: [
      "plan",
      "schedule",
      "organize",
      "list",
      "structure",
      "matrix",
      "priorit",
      "study",
      "learn",
      "read",
      "book",
      "exam",
      "notes",
      "course",
      "habit",
      "clean",
      "batch",
      "email",
      "admin",
    ],
    swatchA: "#2f7d5b",
    swatchB: "#63ab88",
    vars: {
      "--bg": "#eef5f0",
      "--orb-1": "rgba(74, 156, 118, 0.20)",
      "--orb-2": "rgba(146, 198, 162, 0.22)",
      "--orb-3": "rgba(218, 214, 158, 0.18)",
      "--bg-grad":
        "radial-gradient(circle at 12% 10%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 88% 18%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 50% 90%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #e7f0ea 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 255, 253, 0.90)",
      "--surface-solid": "#ffffff",
      "--surface-subtle": "#e7f1eb",
      "--border": "rgba(47, 125, 91, 0.16)",
      "--border-strong": "rgba(47, 125, 91, 0.28)",
      "--text": "#1b2d23",
      "--text-on-bg": "#1b2d23",
      "--muted": "#4c6656",
      "--accent": "#2f7d5b",
      "--accent2": "#549c7a",
      "--accent-dark": "#205c42",
      "--accent-soft": "#e0f0e7",
      "--glow": "rgba(47, 125, 91, 0.21)",
      "--success": "#247654",
      "--shadow": "0 10px 30px rgba(27, 45, 35, 0.06)",
    },
  },
  {
    id: "reflect",
    name: "Soft Dusk",
    shortName: "Reflect",
    series: "All Moods",
    icon: "◑",
    moodLabel: "Ease self-doubt",
    vibe: "Dusty lavender softens overthinking, perfectionism, and fear of failing.",
    psychology: "Muted violet quiets harsh inner critique and supports reflection.",
    patternName: "Quiet Mind",
    keywords: [
      "overthink",
      "confus",
      "decide",
      "choice",
      "stuck",
      "perfect",
      "fear",
      "scared",
      "afraid",
      "fail",
      "doubt",
      "imposter",
      "confidence",
      "worry",
      "judge",
      "kind",
      "creative",
      "design",
      "art",
      "value",
      "meaning",
    ],
    swatchA: "#6b5399",
    swatchB: "#9b84c4",
    vars: {
      "--bg": "#f3f0f8",
      "--orb-1": "rgba(130, 102, 182, 0.20)",
      "--orb-2": "rgba(182, 152, 214, 0.22)",
      "--orb-3": "rgba(216, 178, 200, 0.18)",
      "--bg-grad":
        "radial-gradient(circle at 14% 10%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 86% 20%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 52% 92%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #ede8f5 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 254, 255, 0.90)",
      "--surface-solid": "#ffffff",
      "--surface-subtle": "#eeeaf6",
      "--border": "rgba(107, 83, 153, 0.16)",
      "--border-strong": "rgba(107, 83, 153, 0.28)",
      "--text": "#251d36",
      "--text-on-bg": "#251d36",
      "--muted": "#5e5173",
      "--accent": "#6b5399",
      "--accent2": "#8d74bc",
      "--accent-dark": "#4e3975",
      "--accent-soft": "#ece5f6",
      "--glow": "rgba(107, 83, 153, 0.21)",
      "--success": "#2e7a65",
      "--shadow": "0 10px 30px rgba(37, 29, 54, 0.06)",
    },
  },
  {
    id: "restore",
    name: "Golden Hour",
    shortName: "Restore",
    series: "All Moods",
    icon: "◔",
    moodLabel: "Low energy & wins",
    vibe: "Warm sand and honey-amber comfort tired minds and honor quiet wins.",
    psychology: "Gentle golden tones lift fatigue and reinforce calm satisfaction.",
    patternName: "Warm Rest",
    keywords: [
      "tired",
      "exhaust",
      "burnout",
      "drain",
      "sleepy",
      "energy",
      "rest",
      "win",
      "done",
      "finish",
      "complete",
      "streak",
      "proud",
      "victory",
      "progress",
      "reward",
      "celebrat",
    ],
    swatchA: "#94631e",
    swatchB: "#c99646",
    vars: {
      "--bg": "#f7f3ea",
      "--orb-1": "rgba(204, 156, 74, 0.22)",
      "--orb-2": "rgba(176, 194, 152, 0.20)",
      "--orb-3": "rgba(226, 194, 146, 0.22)",
      "--bg-grad":
        "radial-gradient(circle at 14% 12%, var(--orb-1) 0%, transparent 48%), radial-gradient(circle at 86% 20%, var(--orb-2) 0%, transparent 46%), radial-gradient(circle at 50% 90%, var(--orb-3) 0%, transparent 50%), linear-gradient(160deg, var(--bg) 0%, #f1ebdd 100%)",
      "--bg-pattern": "none",
      "--surface": "rgba(255, 254, 250, 0.90)",
      "--surface-solid": "#fffefb",
      "--surface-subtle": "#f2ece0",
      "--border": "rgba(148, 99, 30, 0.17)",
      "--border-strong": "rgba(148, 99, 30, 0.30)",
      "--text": "#2c2419",
      "--text-on-bg": "#2c2419",
      "--muted": "#665a47",
      "--accent": "#94631e",
      "--accent2": "#c49142",
      "--accent-dark": "#6e4712",
      "--accent-soft": "#f5ebd5",
      "--glow": "rgba(148, 99, 30, 0.20)",
      "--success": "#2e7a58",
      "--shadow": "0 10px 30px rgba(44, 36, 25, 0.06)",
    },
  },
];

export const ANIME_THEME_MAP = new Map(ANIME_THEMES.map((t) => [t.id, t]));

/**
 * Gracefully maps any legacy 18-type theme ID stored in localStorage
 * to its closest color-psychology mood palette.
 */
const LEGACY_THEME_MAP = {
  fire: "momentum",
  fighting: "momentum",
  water: "calm",
  flying: "calm",
  ice: "focus",
  electric: "focus",
  steel: "focus",
  dark: "focus",
  grass: "clarity",
  ground: "clarity",
  rock: "clarity",
  bug: "clarity",
  psychic: "reflect",
  fairy: "reflect",
  poison: "reflect",
  ghost: "reflect",
  normal: "restore",
  dragon: "restore",
};

export function resolveThemeId(id) {
  if (!id || id === "auto") return "auto";
  if (ANIME_THEME_MAP.has(id)) return id;
  if (LEGACY_THEME_MAP[id]) return LEGACY_THEME_MAP[id];
  return "auto";
}

const BLOCKER_THEME_MAP = {
  "I can't start": "momentum",
  "I am overthinking": "reflect",
  "I feel overwhelmed": "calm",
  "I am afraid of failing": "reflect",
  "I don't feel confident": "reflect",
  "I am exhausted": "restore",
  "I keep getting distracted": "focus",
  "I am stuck perfecting": "reflect",
};

const FRAMEWORK_THEME_MAP = {
  // Focus
  pomodoro: "focus",
  flowtime: "focus",

  // Starting / Momentum
  two_minute_rule: "momentum",
  five_second_launch: "momentum",
  eat_the_frog: "momentum",
  woop: "momentum",
  behavioral_activation: "momentum",
  opposite_action: "momentum",

  // Planning / Prioritizing / Clarity
  eisenhower: "clarity",
  time_blocking: "clarity",
  ivy_lee: "clarity",
  one_three_five: "clarity",
  moscow: "clarity",
  abcde: "clarity",
  control_circle: "clarity",

  // Calm / Overwhelm Relief
  mind_sweep: "calm",
  grounding_54321: "calm",
  worry_time: "calm",

  // Reflection / Perfectionism / Resilience
  ugly_first_draft: "reflect",
  self_compassion: "reflect",
  cognitive_defusion: "reflect",
  fear_setting: "reflect",
  values_compass: "reflect",

  // Energy / Restore / Quiet Consistency
  energy_batching: "restore",
  non_zero_day: "restore",
};

/**
 * Adaptive mood & strategy detector (zero API calls):
 * Smoothly selects the palette that calms and supports the user's
 * current view, active strategy, typed words, or selected blocker.
 */
export function detectThemeFromContext({
  text = "",
  blocker = "",
  frameworkId = "",
  view = "",
  affinity = {},
} = {}) {
  if (view === "dashboard") return "restore";
  if (view === "pomodoro") return "focus";
  if (view === "chat") return "calm";
  if (view === "notes") return "clarity";

  if (frameworkId && FRAMEWORK_THEME_MAP[frameworkId]) {
    return FRAMEWORK_THEME_MAP[frameworkId];
  }

  const lowered = String(text || "").toLowerCase();
  if (lowered.trim().length >= 3) {
    let bestId = null;
    let bestScore = 0;
    for (const theme of ANIME_THEMES) {
      let score = 0;
      for (const kw of theme.keywords) {
        if (lowered.includes(kw)) score += 1;
      }
      if (score > 0) {
        const boost = Math.min((Number(affinity[theme.id]) || 0) * 0.12, 0.48);
        const total = score + boost;
        if (total > bestScore) {
          bestScore = total;
          bestId = theme.id;
        }
      }
    }
    if (bestId) return bestId;
  }

  if (blocker && BLOCKER_THEME_MAP[blocker]) {
    return BLOCKER_THEME_MAP[blocker];
  }
  return "calm";
}

export function getEvolutionStage({ promptLength = 0, peaceScore = 20, wins = 0 } = {}) {
  const power = Math.min(
    100,
    Math.round(peaceScore * 0.6 + Math.min(promptLength / 4, 25) + Math.min(wins * 3, 15))
  );
  if (power >= 72) return { stage: 3, label: "Steady flow", power };
  if (power >= 42) return { stage: 2, label: "Finding rhythm", power };
  return { stage: 1, label: "Starting gently", power };
}
