export const FRAMEWORKS = [
  {
    id: "pomodoro",
    name: "Pomodoro Sprint",
    category: "Focus",
    tagline: "Single-task in 25-minute bursts with deliberate 5-minute breaks.",
    bestFor: ["distraction", "fatigue", "overwhelm"],
    defaultMinutes: 25,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set your clear target", physicalAction: `Quiet notifications and write "${focus}" as your single focus for this sprint.`, durationMinutes: 2 },
      { stepOrder: 2, title: "Sprint #1 (Deep Focus)", physicalAction: `Give "${focus}" your full, calm attention until the Pomodoro bell rings.`, durationMinutes: 25 },
      { stepOrder: 3, title: "Energizing reset break", physicalAction: "Stand up, stretch, sip water, and rest your eyes for 5 refreshing minutes.", durationMinutes: 5 },
    ],
  },
  {
    id: "two_minute_rule",
    name: "2-Minute Rule",
    category: "Starting",
    tagline: "Shrink the first step until it takes under 2 minutes to trigger momentum.",
    bestFor: ["overwhelm", "analysis_paralysis", "fatigue"],
    defaultMinutes: 2,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Prepare your launch spot", physicalAction: `Open the exact file, doc, or tool ready for "${focus}".`, durationMinutes: 1 },
      { stepOrder: 2, title: "Spark momentum (2 min)", physicalAction: `Enjoy 2 easy minutes starting "${focus}"—every moment after is a bonus.`, durationMinutes: 2 },
      { stepOrder: 3, title: "Ride the spark or celebrate", physicalAction: "Notice the lightness of having begun; continue 5 more minutes or claim your win.", durationMinutes: 5 },
    ],
  },
  {
    id: "eat_the_frog",
    name: "Eat the Frog",
    category: "Prioritizing",
    tagline: "Finish the single highest-impact intimidating task before anything else.",
    bestFor: ["fear_of_failure", "overwhelm", "imposter_syndrome"],
    defaultMinutes: 30,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Name your big win", physicalAction: `Choose one meaningful slice of "${focus}" to conquer first while your energy is fresh.`, durationMinutes: 2 },
      { stepOrder: 2, title: "Take a bold first bite", physicalAction: `Set a 20-minute timer and dive warmly into the heart of "${focus}" with curiosity.`, durationMinutes: 20 },
      { stepOrder: 3, title: "Celebrate & lock in", physicalAction: "Write one line honoring what you just accomplished and enjoy a well-earned break.", durationMinutes: 5 },
    ],
  },
  {
    id: "eisenhower",
    name: "Eisenhower Matrix",
    category: "Prioritizing",
    tagline: "Sort tasks by Urgent vs. Important into Do, Schedule, Delegate, or Drop.",
    bestFor: ["overwhelm", "analysis_paralysis"],
    defaultMinutes: 15,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Place tasks into quadrants", physicalAction: `Place "${focus}" and everything competing for focus into the 4 clear quadrants.`, durationMinutes: 5 },
      { stepOrder: 2, title: "Spotlight ONE 'Do First' win", physicalAction: "Select your single highest-value urgent task to receive your full attention now.", durationMinutes: 3 },
      { stepOrder: 3, title: "Move #1 forward (10 min)", physicalAction: "Enjoy 10 calm, focused minutes advancing your top Do First priority.", durationMinutes: 10 },
    ],
  },
  {
    id: "time_blocking",
    name: "Time Blocking",
    category: "Planning",
    tagline: "Give every task a fixed calendar block instead of an endless to-do list.",
    bestFor: ["overwhelm", "distraction"],
    defaultMinutes: 20,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Assign 3 blocks", physicalAction: `Create a concrete start/end block for "${focus}" plus 2 supporting blocks today.`, durationMinutes: 5 },
      { stepOrder: 2, title: "Protect the first block", physicalAction: "Close unrelated windows and treat the current block like a real appointment.", durationMinutes: 2 },
      { stepOrder: 3, title: "Wrap with a buffer", physicalAction: "Stop on time and spend 3 minutes jotting where you will resume next.", durationMinutes: 3 },
    ],
  },
  {
    id: "ivy_lee",
    name: "Ivy Lee Top 6",
    category: "Planning",
    tagline: "Write 6 tasks, rank them 1–6 by importance, and finish #1 before touching #2.",
    bestFor: ["analysis_paralysis", "overwhelm"],
    defaultMinutes: 25,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Cap list at 6 priorities", physicalAction: `Place "${focus}" at #1 and choose up to 6 clear priorities for today.`, durationMinutes: 4 },
      { stepOrder: 2, title: "Give #1 your full presence", physicalAction: `Pour your calm focus into "${focus}" first so it shines with steady progress.`, durationMinutes: 15 },
      { stepOrder: 3, title: "Roll over peacefully", physicalAction: "Carry any remaining items gracefully to tomorrow's fresh top 6.", durationMinutes: 3 },
    ],
  },
  {
    id: "one_three_five",
    name: "1-3-5 Rule",
    category: "Planning",
    tagline: "Design a realistic day: 1 Big task, 3 Medium tasks, and 5 Small wins.",
    bestFor: ["overwhelm", "perfectionism"],
    defaultMinutes: 20,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set your 1 Big task", physicalAction: `Put "${focus}" in the single Big slot (or a Medium slot if energy is low).`, durationMinutes: 4 },
      { stepOrder: 2, title: "Clear 1 Small warm-up", physicalAction: "Complete one quick 2-minute Small win to build immediate confidence.", durationMinutes: 2 },
      { stepOrder: 3, title: "Advance the Big task", physicalAction: `Dedicate 15 focused minutes strictly to your main target: "${focus}".`, durationMinutes: 15 },
    ],
  },
  {
    id: "moscow",
    name: "MoSCoW Prioritizer",
    category: "Prioritizing",
    tagline: "Separate Must-haves from Should, Could, and Won't-do-today items.",
    bestFor: ["perfectionism", "overwhelm", "analysis_paralysis"],
    defaultMinutes: 15,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Tag your Must-have", physicalAction: `Define the absolute minimum Must-have deliverable for "${focus}" today.`, durationMinutes: 4 },
      { stepOrder: 2, title: "Park Could & Won't items", physicalAction: "Move nice-to-haves into Could/Won't so scope stops creeping.", durationMinutes: 3 },
      { stepOrder: 3, title: "Ship the Must-have slice", physicalAction: `Build or write only the Must-have core of "${focus}".`, durationMinutes: 10 },
    ],
  },
  {
    id: "abcde",
    name: "ABCDE Method",
    category: "Prioritizing",
    tagline: "Rank every task A (serious consequence) through E (eliminate).",
    bestFor: ["analysis_paralysis", "overwhelm"],
    defaultMinutes: 15,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Spotlight consequences", physicalAction: `Label "${focus}" and other tasks A–E so your highest-impact wins stand out clearly.`, durationMinutes: 4 },
      { stepOrder: 2, title: "Free up space", physicalAction: "Gracefully release or defer one low-value E task to reclaim calm energy.", durationMinutes: 2 },
      { stepOrder: 3, title: "Energize A-1 first", physicalAction: "Give 15 focused minutes to your most meaningful A-1 task first.", durationMinutes: 15 },
    ],
  },
  {
    id: "woop",
    name: "WOOP Goal Journey",
    category: "Starting",
    tagline: "Wish, Outcome, Obstacle, and a concrete If-Then Plan to beat friction.",
    bestFor: ["fear_of_failure", "imposter_syndrome", "distraction"],
    defaultMinutes: 15,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Write Wish & Outcome", physicalAction: `State your realistic wish for "${focus}" and how finishing it will feel.`, durationMinutes: 3 },
      { stepOrder: 2, title: "Create If-Then trigger", physicalAction: "Name the #1 internal obstacle and write: 'If [obstacle], then I will [tiny action].'", durationMinutes: 4 },
      { stepOrder: 3, title: "Trigger the first action", physicalAction: "Execute your 'Then' action right now for 5 minutes.", durationMinutes: 5 },
    ],
  },
  {
    id: "five_second_launch",
    name: "5-Second Launch",
    category: "Starting",
    tagline: "Count 5-4-3-2-1 out loud and move physically before hesitation takes over.",
    bestFor: ["fear_of_failure", "analysis_paralysis", "fatigue"],
    defaultMinutes: 10,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Launch with 5-4-3-2-1", physicalAction: `Choose one energizing physical gesture that kicks off "${focus}".`, durationMinutes: 1 },
      { stepOrder: 2, title: "Move on 1", physicalAction: "Count down 5-4-3-2-1 aloud and step straight into your launch move with spark.", durationMinutes: 2 },
      { stepOrder: 3, title: "Flow forward 8 min", physicalAction: `Enjoy 8 bright minutes of continuous progress on "${focus}" as momentum builds.`, durationMinutes: 8 },
    ],
  },
  {
    id: "ugly_first_draft",
    name: "Ugly First Draft",
    category: "Perfectionism",
    tagline: "Give yourself permission to make version 0.1 messy so it actually exists.",
    bestFor: ["perfectionism", "imposter_syndrome", "fear_of_failure"],
    defaultMinutes: 15,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set free-flow mode", physicalAction: `Open a fresh draft for "${focus}" titled "[FIRST DRAFT — PURE IDEAS]" to invite creativity.`, durationMinutes: 1 },
      { stepOrder: 2, title: "Creative 10-minute pour", physicalAction: "Let rough bullets, sketches, or skeleton code flow freely forward while ideas are warm.", durationMinutes: 10 },
      { stepOrder: 3, title: "Spot your favorite spark", physicalAction: "Admire the draft you just brought to life and circle one spot to refine next.", durationMinutes: 3 },
    ],
  },
  {
    id: "mind_sweep",
    name: "Mind Sweep & Park",
    category: "Overwhelm",
    tagline: "Capture every looping thought onto paper, pick 1 action, park the rest.",
    bestFor: ["overwhelm", "distraction", "analysis_paralysis"],
    defaultMinutes: 12,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set your clear calm space", physicalAction: `List every open loop pulling at your attention for 3 refreshing minutes.`, durationMinutes: 3 },
      { stepOrder: 2, title: "Spotlight ONE focus", physicalAction: `Choose "${focus}" as your sole active focus and tuck the rest safely into your Parking Lot.`, durationMinutes: 2 },
      { stepOrder: 3, title: "Enjoy one clear step", physicalAction: `Give "${focus}" 7 peaceful minutes with a light, uncluttered mind.`, durationMinutes: 7 },
    ],
  },
  {
    id: "energy_batching",
    name: "Energy-Based Batching",
    category: "Energy",
    tagline: "Match deep, routine, and easy tasks to Peak, Steady, or Low energy.",
    bestFor: ["fatigue", "overwhelm"],
    defaultMinutes: 20,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Check current battery", physicalAction: "Rate your energy (Peak / Steady / Low) and match task difficulty honestly.", durationMinutes: 2 },
      { stepOrder: 2, title: "Batch similar effort", physicalAction: `Group 2–3 tasks at the same energy tier around "${focus}".`, durationMinutes: 3 },
      { stepOrder: 3, title: "Run one matched sprint", physicalAction: "Complete the single task that fits your real energy right now.", durationMinutes: 15 },
    ],
  },
  {
    id: "flowtime",
    name: "Flowtime (90-Min Wave)",
    category: "Focus",
    tagline: "Ride natural ultradian focus waves, then take a proportional recovery break.",
    bestFor: ["distraction", "fatigue"],
    defaultMinutes: 50,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set entry cue", physicalAction: `Clear your desk, put on focus audio if helpful, and set "${focus}" as your wave target.`, durationMinutes: 2 },
      { stepOrder: 2, title: "Ride the deep wave", physicalAction: `Work continuously on "${focus}" until focus naturally dips (target 45–90 min).`, durationMinutes: 45 },
      { stepOrder: 3, title: "Proportional recovery", physicalAction: "Take a 15–20 minute screen-free recharge to preserve stamina for wave #2.", durationMinutes: 15 },
    ],
  },
  {
    id: "behavioral_activation",
    name: "Behavioral Activation",
    category: "Bounce-Back",
    tagline: "Act gently before motivation arrives, then measure the real mood lift.",
    bestFor: ["fatigue", "overwhelm", "fear_of_failure"],
    defaultMinutes: 10,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Rate starting mood", physicalAction: "Score your mood 1–10 honestly without trying to force positivity.", durationMinutes: 1 },
      { stepOrder: 2, title: "Take 1 tiny mastery/pleasure step", physicalAction: `Spend 5 gentle minutes doing a small doable slice of "${focus}".`, durationMinutes: 5 },
      { stepOrder: 3, title: "Re-check mood delta", physicalAction: "Rate your mood again and notice any small upward shift.", durationMinutes: 1 },
    ],
  },
  {
    id: "opposite_action",
    name: "Opposite Action (DBT)",
    category: "Bounce-Back",
    tagline: "Spot the avoidance urge and execute its calm physical opposite for 60 seconds.",
    bestFor: ["fear_of_failure", "imposter_syndrome", "overwhelm"],
    defaultMinutes: 5,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Spot the pull gently", physicalAction: "Notice what your mind suggests right now with calm curiosity.", durationMinutes: 1 },
      { stepOrder: 2, title: "60-second brave step", physicalAction: `Turn warmly toward "${focus}" for 60 steady seconds to open momentum.`, durationMinutes: 2 },
      { stepOrder: 3, title: "Notice your strength", physicalAction: "Feel the quiet pride of stepping forward with calm courage.", durationMinutes: 2 },
    ],
  },
  {
    id: "self_compassion",
    name: "Self-Compassion Break",
    category: "Bounce-Back",
    tagline: "Replace harsh self-blame with mindful honesty, common humanity, and a kind next step.",
    bestFor: ["imposter_syndrome", "perfectionism", "fear_of_failure"],
    defaultMinutes: 8,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Acknowledge with warmth", physicalAction: "Tell yourself gently: 'This moment feels full—and I can meet it kindly.'", durationMinutes: 2 },
      { stepOrder: 2, title: "Share common humanity", physicalAction: "Remember that every capable person learns through imperfect steps just like this.", durationMinutes: 2 },
      { stepOrder: 3, title: "Offer one kind step", physicalAction: `Give yourself 4 calm, supportive minutes to move "${focus}" forward.`, durationMinutes: 4 },
    ],
  },
  {
    id: "control_circle",
    name: "Control Circle (Stoic)",
    category: "Bounce-Back",
    tagline: "Separate what's inside your control from outside noise so energy stops leaking.",
    bestFor: ["overwhelm", "analysis_paralysis", "fear_of_failure"],
    defaultMinutes: 10,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Sort stressors", physicalAction: "Place each worry into 'In My Control' vs 'Outside My Control'.", durationMinutes: 3 },
      { stepOrder: 2, title: "Release the outer ring", physicalAction: "Consciously set aside what you cannot directly change today.", durationMinutes: 2 },
      { stepOrder: 3, title: "Act inside the inner ring", physicalAction: `Pick one controllable action for "${focus}" and do it for 5 minutes.`, durationMinutes: 5 },
    ],
  },
  {
    id: "grounding_54321",
    name: "5-4-3-2-1 Grounding",
    category: "Bounce-Back",
    tagline: "Calm a spiraling nervous system through all 5 senses before restarting work.",
    bestFor: ["overwhelm", "fatigue", "distraction"],
    defaultMinutes: 5,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Complete the 5-sense scan", physicalAction: "Slowly name 5 things you see, 4 feel, 3 hear, 2 smell, and 1 taste.", durationMinutes: 3 },
      { stepOrder: 2, title: "Take 1 slow exhale", physicalAction: "Drop your shoulders and exhale longer than you inhale.", durationMinutes: 1 },
      { stepOrder: 3, title: "Re-enter gently", physicalAction: `Open only one tab or page for "${focus}".`, durationMinutes: 2 },
    ],
  },
  {
    id: "non_zero_day",
    name: "Non-Zero Day",
    category: "Bounce-Back",
    tagline: "Shrink your goal to a 1% floor so even your hardest day builds self-trust.",
    bestFor: ["fatigue", "overwhelm", "fear_of_failure"],
    defaultMinutes: 3,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Set your easy 1% win", physicalAction: `Choose one tiny, welcoming slice of "${focus}" that feels light and doable.`, durationMinutes: 1 },
      { stepOrder: 2, title: "Celebrate the 1% move", physicalAction: "Complete your floor action right now and savor the spark of showing up.", durationMinutes: 2 },
      { stepOrder: 3, title: "Honor your Non-Zero Day", physicalAction: "Stamp today Non-Zero and watch self-trust grow one honest step at a time.", durationMinutes: 1 },
    ],
  },
  {
    id: "cognitive_defusion",
    name: "Cognitive Defusion (ACT)",
    category: "Bounce-Back",
    tagline: "Unhook from harsh thoughts by noticing them as passing mental stories.",
    bestFor: ["imposter_syndrome", "fear_of_failure", "analysis_paralysis"],
    defaultMinutes: 8,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Notice the thought gently", physicalAction: "Write down the passing sentence repeating in your head.", durationMinutes: 2 },
      { stepOrder: 2, title: "See it as a story", physicalAction: "Smile softly and reframe it as: 'I notice my mind is telling the story that...'", durationMinutes: 2 },
      { stepOrder: 3, title: "Move forward freely", physicalAction: `Enjoy 4 calm minutes advancing "${focus}" while the thought drifts quietly past.`, durationMinutes: 4 },
    ],
  },
  {
    id: "fear_setting",
    name: "Fear-Setting Map",
    category: "Bounce-Back",
    tagline: "Define the worst case, plan prevention & repair, and weigh the cost of inaction.",
    bestFor: ["fear_of_failure", "analysis_paralysis", "perfectionism"],
    defaultMinutes: 12,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Name worst case clearly", physicalAction: `Write down what realistically goes wrong if "${focus}" is imperfect.`, durationMinutes: 3 },
      { stepOrder: 2, title: "Add prevent & repair", physicalAction: "List one prevention step and one backup recovery move.", durationMinutes: 4 },
      { stepOrder: 3, title: "Take one low-risk test", physicalAction: `Test the smallest reversible piece of "${focus}" for 5 minutes.`, durationMinutes: 5 },
    ],
  },
  {
    id: "values_compass",
    name: "Values Compass (ACT)",
    category: "Bounce-Back",
    tagline: "Reconnect to what genuinely matters to you when motivation feels empty.",
    bestFor: ["fatigue", "imposter_syndrome", "overwhelm"],
    defaultMinutes: 10,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Pick 2 core values", physicalAction: "Choose two values that feel true right now (e.g., Growth, Peace, Kindness).", durationMinutes: 2 },
      { stepOrder: 2, title: "Link task to value", physicalAction: `Write how one slice of "${focus}" honors those values today.`, durationMinutes: 3 },
      { stepOrder: 3, title: "One values-led step", physicalAction: "Spend 5 calm minutes acting in alignment with your compass.", durationMinutes: 5 },
    ],
  },
  {
    id: "worry_time",
    name: "Worry Time Vault",
    category: "Bounce-Back",
    tagline: "Postpone looping worries into a sealed 15-min slot later so you can think clearly now.",
    bestFor: ["overwhelm", "distraction", "analysis_paralysis"],
    defaultMinutes: 10,
    starterSteps: (focus) => [
      { stepOrder: 1, title: "Schedule your worry slot", physicalAction: "Place looping thoughts safely into a dedicated review slot later today.", durationMinutes: 3 },
      { stepOrder: 2, title: "Reclaim the present moment", physicalAction: "Tell yourself gently: 'I'll give that thoughtful care later—right now is for calm action.'", durationMinutes: 1 },
      { stepOrder: 3, title: "Enjoy 6 clear minutes", physicalAction: `Give "${focus}" 6 peaceful, open-hearted minutes of attention.`, durationMinutes: 6 },
    ],
  },
];

export const FRAMEWORK_MAP = new Map(FRAMEWORKS.map((f) => [f.id, f]));

const STATE_RECOMMENDATIONS = {
  overwhelm: ["mind_sweep", "one_three_five", "eisenhower"],
  analysis_paralysis: ["two_minute_rule", "ivy_lee", "five_second_launch"],
  perfectionism: ["ugly_first_draft", "moscow", "two_minute_rule"],
  fear_of_failure: ["woop", "five_second_launch", "eat_the_frog"],
  imposter_syndrome: ["woop", "ugly_first_draft", "eat_the_frog"],
  fatigue: ["energy_batching", "two_minute_rule", "pomodoro"],
  distraction: ["pomodoro", "time_blocking", "flowtime"],
};

export function getFallbackRecommendations(detectedState, energyLevel = "medium", availableMinutes = 25) {
  const baseIds = STATE_RECOMMENDATIONS[detectedState] || ["pomodoro", "two_minute_rule", "eisenhower"];
  const picked = [...baseIds];

  if (energyLevel === "low" && !picked.includes("energy_batching")) {
    picked[2] = "energy_batching";
  } else if (availableMinutes >= 60 && !picked.includes("flowtime")) {
    picked[2] = "flowtime";
  }

  return picked.slice(0, 3).map((id) => {
    const fw = FRAMEWORK_MAP.get(id) || FRAMEWORKS[0];
    return {
      id: fw.id,
      reason: `Strong match for ${detectedState.replace(/_/g, " ")} (${fw.defaultMinutes} min): ${fw.tagline}`,
    };
  });
}

export function buildFallbackSteps(frameworkId, coreFocus, energyLevel = "medium") {
  const fw = FRAMEWORK_MAP.get(frameworkId) || FRAMEWORKS[0];
  const steps = fw.starterSteps(coreFocus || "your core task");
  if (energyLevel === "low") {
    return steps.map((s) => ({
      ...s,
      durationMinutes: Math.min(s.durationMinutes, 5),
    }));
  }
  return steps;
}
