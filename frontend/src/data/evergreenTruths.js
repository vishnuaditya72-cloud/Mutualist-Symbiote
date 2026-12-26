/**
 * Timeless, evergreen reflections grounded in awareness, thought-as-perception,
 * and inspiration-over-pressure — tailored gently to the user's emotional state.
 * Each reflection is 2–3 calm sentences meant to free the mind, never force emotion.
 */
export const EVERGREEN_TRUTHS = {
  overwhelm: [
    {
      title: "Space Before Action",
      text: "A crowded mind leaves no space for the heart. Thinking is a filter through which you see your life—not reality itself. When you let the extra thoughts settle, the single next step becomes calm and clear.",
    },
    {
      title: "One Thought at a Time",
      text: "Thinking creates the feeling of carrying everything at once, even when only one small thing sits in front of you. Thought is not reality, yet it shapes how heavy a moment feels. Gently step out of the crowd of thoughts and touch just one piece.",
    },
  ],
  analysis_paralysis: [
    {
      title: "Out of the Quicksand",
      text: "Thinking is like quicksand: the more you fight or analyze a thought, the deeper the stress pulls you in. Don't believe everything you think—the less you think, the more naturally you act. Clarity shows up while you move, not while you wait.",
    },
    {
      title: "Awareness Opens the Door",
      text: "The moment we think about our thoughts, we step onto a rollercoaster of judging, evaluating, and questioning. We cannot change what we are not aware of—and once you simply see the loop, it begins to loosen on its own. Take one light physical step and let the mind follow.",
    },
  ],
  perfectionism: [
    {
      title: "Free of Harsh Judgment",
      text: "Stress takes root when we cast old beliefs, rigid standards, and harsh criticism onto a single thought. Working with calm energy happens when the mind lets go of ego and extra noise. Leave perfection for later—acting freely creates momentum that thinking never can.",
    },
    {
      title: "Inspiration Over Pressure",
      text: "Inspiration pulls you toward what matters with interest and ease, while desperation pushes you forward with heavy pressure. When you drop the need to be flawless, your natural curiosity comes back online. Let a simple first version exist without judging it.",
    },
  ],
  fear_of_failure: [
    {
      title: "Thoughts Are Not Facts",
      text: "Thought is not reality, yet it is through thought that our fears feel completely real. Self-doubt, anxiety, and guilt grow only when we treat a passing story as a permanent truth. Notice the fear softly without obeying it, and move one gentle step forward.",
    },
    {
      title: "Acting Restores Energy",
      text: "Thinking about what could go wrong quietly drains energy and creates pressure. Acting—even in one small, warm step—invites fresh energy and quiet confidence right back. Moving forward gently reveals that you are far more capable than worry suggests.",
    },
  ],
  imposter_syndrome: [
    {
      title: "Conditioning Is Not Truth",
      text: "Self-doubt and unworthiness are born when old conditioning and harsh judgments layer themselves onto a single thought. We cannot change what we are not aware of, and once you see those stories for what they are, they lose their grip. You are allowed to learn and build right where you are.",
    },
    {
      title: "Don't Believe Every Story",
      text: "Don't believe everything you think—especially the quiet voice comparing your beginning to someone else's finish line. Thinking is a perception of reality, never reality itself. Step back into honest action, where calm proof speaks louder than doubt.",
    },
  ],
  distraction: [
    {
      title: "Unpause Your Action",
      text: "Procrastination is simply hitting pause on action and stepping into extra thinking instead. The less you think about whether you feel like starting, the easier it is to focus without hesitation. Quiet the extra noise and give just two calm minutes to what's in front of you.",
    },
    {
      title: "The Mind Settles in Motion",
      text: "Acting is energizing and inspiring, while endless mental debate quietly drains you. When you drop the pull of wandering thoughts, focus arrives naturally without forcing it. Start small, and let interest pull you forward.",
    },
  ],
  fatigue: [
    {
      title: "Pulled, Never Pushed",
      text: "Inspiration pulls you toward what you want with gentle energy; desperation pushes you through pressure and exhaustion. A mind crowded with self-criticism and urgency makes even simple work feel heavy. Release the rush for a moment and take one unhurried, kind step.",
    },
    {
      title: "Peace Fuels Focus",
      text: "Genuine energy returns when the mind rests free of random thoughts, anger, and self-pressure. Thinking about how tired you are only amplifies the weight—like quicksand pulling deeper. Choose the gentlest possible move today and let peace carry it.",
    },
  ],
};

const BLOCKER_TO_STATE = {
  "I can't start": "analysis_paralysis",
  "I am overthinking": "analysis_paralysis",
  "I feel overwhelmed": "overwhelm",
  "I am afraid of failing": "fear_of_failure",
  "I don't feel confident": "imposter_syndrome",
  "I am exhausted": "fatigue",
  "I keep getting distracted": "distraction",
  "I am stuck perfecting": "perfectionism",
};

export function pickEvergreenTruth({ detectedState, selectedBlocker, seedText = "" } = {}) {
  const state =
    EVERGREEN_TRUTHS[detectedState]
      ? detectedState
      : BLOCKER_TO_STATE[selectedBlocker] || "overwhelm";
  const pool = EVERGREEN_TRUTHS[state];
  const hash = [...String(seedText || state)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return pool[hash % pool.length];
}
