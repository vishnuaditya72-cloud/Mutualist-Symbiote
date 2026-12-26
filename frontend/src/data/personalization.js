export const AGE_PROFILES = [
  {
    id: "student",
    label: "Student (10–17)",
    tone: "Encouraging, simple, playful, zero jargon",
    promptHint: "e.g., I have homework and keep watching videos instead...",
    defaultPace: "gentle",
    defaultMinutes: 15,
    greeting: "Let's turn that tricky task into one small, calm win.",
  },
  {
    id: "young_adult",
    label: "Young Adult (18–25)",
    tone: "Relatable, practical, confidence-building",
    promptHint: "e.g., Avoiding my project/exam prep because it feels huge...",
    defaultPace: "balanced",
    defaultMinutes: 25,
    greeting: "You don't need motivation first — just one clear, calm step.",
  },
  {
    id: "professional",
    label: "Working Pro (26–45)",
    tone: "Crisp, grounded, high-leverage, stress-reducing",
    promptHint: "e.g., Drowning in emails, deadlines, and context switching...",
    defaultPace: "balanced",
    defaultMinutes: 25,
    greeting: "Clear the noise, protect your peace, and finish what actually matters.",
  },
  {
    id: "seasoned",
    label: "Seasoned / Senior (45+)",
    tone: "Respectful, steady, peaceful, sustainable pacing",
    promptHint: "e.g., Planning a personal goal or routine without feeling rushed...",
    defaultPace: "gentle",
    defaultMinutes: 20,
    greeting: "Steady calm progress beats rushing every time.",
  },
  {
    id: "everyone",
    label: "Everyone",
    tone: "Warm, calm, clear, universally welcoming",
    promptHint: "e.g., What's making it hard to begin right now?",
    defaultPace: "balanced",
    defaultMinutes: 25,
    greeting: "Breathe easy, pick one tiny step, and let momentum carry you.",
  },
];

export const PACE_OPTIONS = [
  { id: "gentle", label: "Gentle", hint: "Tiny calm steps, extra breathing room" },
  { id: "balanced", label: "Balanced", hint: "Steady focus & restful breaks" },
  { id: "focused", label: "Focused Push", hint: "Longer uninterrupted sprints" },
];

export const CALM_STYLES = [
  { id: "breathing", label: "Box / 4-4-6 Breathing" },
  { id: "grounding", label: "5-4-3-2-1 Grounding" },
  { id: "body_scan", label: "Shoulder & Jaw Release" },
  { id: "gratitude", label: "Quiet One-Line Reset" },
];

export const DEFAULT_PROFILE = {
  name: "",
  ageGroup: "everyone",
  pace: "balanced",
  calmStyle: "breathing",
};

export function getAgeProfile(id) {
  return AGE_PROFILES.find((p) => p.id === id) || AGE_PROFILES[AGE_PROFILES.length - 1];
}

export function computePeaceScore({ breathRounds = 0, wins = 0, focusMinutes = 0, completedJourneys = 0 }) {
  const raw =
    20 +
    Math.min(breathRounds * 6, 30) +
    Math.min(wins * 4, 25) +
    Math.min(Math.round(focusMinutes / 5) * 2, 15) +
    Math.min(completedJourneys * 5, 10);
  return Math.min(100, Math.max(0, raw));
}

export function getPeaceLevelLabel(score) {
  if (score >= 80) return "Deep Calm Focus";
  if (score >= 60) return "Steady Momentum";
  if (score >= 40) return "Building Peace";
  return "Gentle Start";
}
