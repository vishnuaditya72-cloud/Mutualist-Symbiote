import { StateGraph, Annotation, START, END } from "@langchain/langgraph";
import { createLogger, traceStep } from "../logger.js";
import { LANGUAGE_MAP, normalizeLangCode } from "../languages.js";
import {
  FRAMEWORKS,
  FRAMEWORK_MAP,
  getFallbackRecommendations,
  buildFallbackSteps,
} from "../frameworks.js";

const graphLog = createLogger("langgraph");
const SARVAM_CHAT_URL = "https://api.sarvam.ai/v2/chat/completions";

/**
 * Direct Sarvam v2 chat call so `reasoning_effort: "low"` and `max_tokens`
 * are faithfully forwarded (LangChain's @langchain/openai v0.3 drops reasoning_effort,
 * causing sarvam-105b to burn 400-1000 extra reasoning tokens per call).
 */
async function invokeBounded(systemPrompt, userPrompt, maxTokens = 450, log = graphLog, jsonMode = true) {
  const apiKey = process.env.SARVAM_API_KEY || "";
  const model = process.env.SARVAM_MODEL || "sarvam-105b";
  if (!apiKey) {
    const err = new Error("SARVAM_API_KEY is missing.");
    err.status = 401;
    err.code = "invalid_api_key_error";
    throw err;
  }

  const cleanUser = String(userPrompt || "").replace(/\s+/g, " ").trim().slice(0, 2000);
  const res = await fetch(SARVAM_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      reasoning_effort: "none",
      max_tokens: maxTokens,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: cleanUser },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  const text = await res.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = { message: text.slice(0, 300) };
  }

  if (!res.ok) {
    const err = new Error(payload?.error?.message || payload?.message || `Sarvam HTTP ${res.status}`);
    err.status = res.status;
    err.code =
      payload?.error?.code ||
      (res.status === 401 || res.status === 403 ? "invalid_api_key_error" : "sarvam_error");
    throw err;
  }

  const usage = payload?.usage;
  if (usage) {
    log.info("Sarvam usage", {
      step: "llm_usage",
      model,
      promptCount: usage.prompt_tokens,
      completionCount: usage.completion_tokens,
      reasoningCount: usage.completion_tokens_details?.reasoning_tokens ?? 0,
      totalCount: usage.total_tokens,
    });
  }

  return {
    content: payload?.choices?.[0]?.message?.content || "",
  };
}

const VALID_STATES = new Set([
  "imposter_syndrome",
  "analysis_paralysis",
  "perfectionism",
  "fear_of_failure",
  "overwhelm",
  "fatigue",
  "distraction",
]);

function extractTextContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("\n");
  }
  return "";
}

function parseJsonResponse(content, log, step) {
  const text = extractTextContent(content);
  const cleaned = text.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    log.error("LLM did not return valid JSON object", {
      step,
      rawLength: text.length,
    });
    throw new Error("Model did not return valid JSON.");
  }
  let parsed;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch (err) {
    log.error("Failed to parse LLM JSON", {
      step,
      err,
      rawLength: text.length,
    });
    throw new Error("Model returned malformed JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    log.error("Parsed LLM response is not an object", { step });
    throw new Error("Model response must be a JSON object.");
  }
  return parsed;
}

function asNonEmptyString(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function sanitizeDuration(value, fallback = 2) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.max(Math.round(n), 1), 90);
}

function normalizeRecommendations(raw, detectedState, energyLevel, availableMinutes) {
  const valid = Array.isArray(raw)
    ? raw
        .filter(
          (item) =>
            item &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            FRAMEWORK_MAP.has(item.id)
        )
        .slice(0, 3)
        .map((item) => ({
          id: item.id,
          reason: asNonEmptyString(
            item.reason,
            FRAMEWORK_MAP.get(item.id).tagline
          ),
        }))
    : [];

  const seen = new Set(valid.map((v) => v.id));
  if (valid.length < 3) {
    for (const fb of getFallbackRecommendations(detectedState, energyLevel, availableMinutes)) {
      if (!seen.has(fb.id)) {
        valid.push(fb);
        seen.add(fb.id);
      }
      if (valid.length >= 3) break;
    }
  }
  return valid;
}

const frameworkCatalogPrompt = FRAMEWORKS.map(
  (f) => `- ${f.id}: ${f.name} (${f.category}, ~${f.defaultMinutes}m)`
).join("\n");

// 1. Define the LangGraph State Schema
const CoachState = Annotation.Root({
  requestId: Annotation({ reducer: (_, y) => y, default: () => "" }),
  selectedBlocker: Annotation({ reducer: (_, y) => y, default: () => "" }),
  brainDump: Annotation({ reducer: (_, y) => y, default: () => "" }),
  energyLevel: Annotation({ reducer: (_, y) => y, default: () => "medium" }),
  availableMinutes: Annotation({ reducer: (_, y) => y, default: () => 25 }),
  inputLanguage: Annotation({ reducer: (_, y) => y, default: () => "auto" }),
  replyLanguage: Annotation({ reducer: (_, y) => y, default: () => "match" }),
  pastWins: Annotation({ reducer: (_, y) => y, default: () => [] }),

  // Computed by graph nodes
  languageCode: Annotation({ reducer: (_, y) => y, default: () => "en-IN" }),
  isRelevant: Annotation({ reducer: (_, y) => y, default: () => true }),
  redirectMessage: Annotation({ reducer: (_, y) => y, default: () => "" }),
  detectedState: Annotation({ reducer: (_, y) => y, default: () => "overwhelm" }),
  safetyTriggered: Annotation({ reducer: (_, y) => y, default: () => false }),
  coreFocus: Annotation({ reducer: (_, y) => y, default: () => "" }),
  parkingLot: Annotation({ reducer: (_, y) => y, default: () => [] }),
  recommendedFrameworks: Annotation({ reducer: (_, y) => y, default: () => [] }),
  emotionalReset: Annotation({ reducer: (_, y) => y, default: () => "" }),
  evergreenTruth: Annotation({ reducer: (_, y) => y, default: () => "" }),
  groundingExercise: Annotation({ reducer: (_, y) => y, default: () => "" }),
  microTasks: Annotation({ reducer: (_, y) => y, default: () => [] }),
});

// 2. Node A: Strict Scope Check, Clinical Safety Check, Triage & Top-3 Framework Recommendations
async function triageNode(state) {
  const log = graphLog.child({ requestId: state.requestId });
  return traceStep(
    log,
    "triageNode",
    async () => {
      const explicitReply =
        state.replyLanguage &&
        state.replyLanguage !== "match" &&
        state.replyLanguage !== "auto" &&
        LANGUAGE_MAP.has(normalizeLangCode(state.replyLanguage, ""))
          ? normalizeLangCode(state.replyLanguage)
          : null;
      const hintMeta =
        state.inputLanguage &&
        state.inputLanguage !== "auto" &&
        state.inputLanguage !== "unknown"
          ? LANGUAGE_MAP.get(normalizeLangCode(state.inputLanguage, ""))
          : null;
      const langDirective = explicitReply
        ? `LANGUAGE RULE: Write ALL human-readable fields ("redirectMessage", "coreFocus", "parkingLot", and each framework "reason") in ${LANGUAGE_MAP.get(explicitReply)?.name || explicitReply} (${explicitReply}). Set "detectedLanguage": "${explicitReply}".`
        : `LANGUAGE RULE: Detect the language (and script/code-mix) of the user's brain dump${hintMeta ? ` (hint: ${hintMeta.name} / ${hintMeta.code})` : ""} and write ALL human-readable fields ("redirectMessage", "coreFocus", "parkingLot", and each framework "reason") in that EXACT SAME language. Set "detectedLanguage" to its BCP-47 code (e.g., "en-IN", "hi-IN", "te-IN", "ta-IN", "bn-IN").`;

      const systemPrompt = `You are a strict, calm psychological action coach dedicated ONLY to breaking procrastination, overwhelm, overthinking, perfectionism, distraction, low motivation, fatigue, and starting/completing tasks.
Analyze the user's brain dump, selected blocker, energy level (${state.energyLevel}), and available time (${state.availableMinutes} min).

${langDirective}

STEP 1 — CRITICAL SAFETY CHECK:
Set "safetyTriggered": true ONLY if the user expresses severe hopelessness, self-harm, crisis, inability to sleep for days with racing impulsive thoughts (possible mania), or acute clinical distress.

STEP 2 — STRICT RELEVANCE / SCOPE CHECK (if safetyTriggered is false):
Set "isRelevant": false if the input is:
- random gibberish, keyboard mash, pasted error logs, code stack traces, or nonsense
- unrelated trivia, weather, jokes, sports, movies, recipes, general chit-chat, or requests outside procrastination/productivity/emotional focus
If "isRelevant": false, provide a warm, firm "redirectMessage" explaining this app is strictly for procrastination, focus, and task-starting friction, and invite them to share one real task they're delaying.

STEP 3 — If relevant:
- Separate thoughts into ONE immediate "coreFocus" and a "parkingLot" for unrelated worries.
- Classify "detectedState" as one of: "imposter_syndrome", "analysis_paralysis", "perfectionism", "fear_of_failure", "overwhelm", "fatigue", "distraction".
- Pick the TOP 3 best productivity frameworks from:
${frameworkCatalogPrompt}

Return ONLY valid JSON:
{
  "safetyTriggered": boolean,
  "isRelevant": boolean,
  "detectedLanguage": "BCP-47 code like en-IN, hi-IN, te-IN, ta-IN",
  "redirectMessage": "string (empty if relevant)",
  "detectedState": "string",
  "coreFocus": "The single most manageable thing to focus on right now",
  "parkingLot": ["Unrelated worry 1"],
  "recommendedFrameworks": [
    { "id": "framework_id", "reason": "One short sentence why this fits" }
  ]
}`;

      const response = await invokeBounded(
        systemPrompt,
        `Selected Blocker: ${state.selectedBlocker}\nEnergy: ${state.energyLevel}\nTime Available: ${state.availableMinutes} min\nBrain Dump: ${state.brainDump}`,
        900,
        log
      );

      const parsed = parseJsonResponse(response.content, log, "triageNode");
      const safetyTriggered = parsed.safetyTriggered === true;
      const isRelevant = safetyTriggered ? true : parsed.isRelevant !== false;
      const languageCode = explicitReply
        ? explicitReply
        : normalizeLangCode(
            parsed.detectedLanguage ||
              (hintMeta ? hintMeta.code : "en-IN"),
            "en-IN"
          );

      if (safetyTriggered) {
        log.warn("Clinical safety boundary triggered in triageNode", {
          step: "triageNode",
        });
      }

      if (!isRelevant) {
        log.info("Off-topic or irrelevant prompt rejected by triageNode", {
          step: "triageNode_scope_reject",
        });
        return {
          safetyTriggered: false,
          isRelevant: false,
          languageCode,
          redirectMessage: asNonEmptyString(
            parsed.redirectMessage,
            "I'm strictly a procrastination and focus coach. Please share a real task you're putting off or what's stopping you from starting."
          ),
          coreFocus: "",
          parkingLot: [],
          recommendedFrameworks: [],
        };
      }

      const detectedState = VALID_STATES.has(parsed.detectedState)
        ? parsed.detectedState
        : "overwhelm";
      const parkingLot = Array.isArray(parsed.parkingLot)
        ? parsed.parkingLot
            .filter((item) => typeof item === "string" && item.trim())
            .map((item) => item.trim())
        : [];

      const recommendedFrameworks = safetyTriggered
        ? []
        : normalizeRecommendations(
            parsed.recommendedFrameworks,
            detectedState,
            state.energyLevel,
            state.availableMinutes
          );

      return {
        detectedState,
        safetyTriggered,
        isRelevant: true,
        languageCode,
        redirectMessage: "",
        coreFocus: asNonEmptyString(parsed.coreFocus, "Pick one small task"),
        parkingLot,
        recommendedFrameworks,
      };
    },
    { blocker: state.selectedBlocker, brainDumpLength: state.brainDump.length }
  );
}

// 3. Node B: Safety Boundary Node (Stops productivity coaching)
async function safetyNode(state) {
  const log = graphLog.child({ requestId: state.requestId });
  return traceStep(log, "safetyNode", async () => ({
    coreFocus: "",
    parkingLot: [],
    recommendedFrameworks: [],
    emotionalReset:
      "It sounds like you are carrying something really heavy right now, and productivity is not the priority today. Please pause work and connect with someone who can support you properly.",
    groundingExercise:
      "If you are in India, you can call Tele-MANAS at 14416 (24/7, free, confidential mental health support) or reach out to a trusted friend, family member, or clinician.",
    microTasks: [],
  }));
}

// 4. Node C: Emotional Reset & Evidence Locker Node
async function emotionalResetNode(state) {
  const log = graphLog.child({ requestId: state.requestId });
  return traceStep(
    log,
    "emotionalResetNode",
    async () => {
      const winsContext =
        state.pastWins.length > 0
          ? `User's Past Evidence of Competence:\n- ${state.pastWins.join("\n- ")}`
          : "No past wins logged yet.";

      const resetLangCode = state.languageCode || "en-IN";
      const resetLangName = LANGUAGE_MAP.get(resetLangCode)?.name || "English";

      const systemPrompt = `You are a deeply inspiring, warm, grounded action coach dedicated to awakening clarity, enthusiasm, and calm forward movement.
Your words should genuinely lift the user's spirits, spark curiosity, and feel worth reading—NEVER scolding, NEVER clinical, NEVER hollow toxic positivity ("You're amazing, crush it!").

LANGUAGE RULE: Write ALL output fields ("emotionalReset", "evergreenTruth", "groundingExercise") naturally in ${resetLangName} (${resetLangCode}).

Acknowledge the user's emotional state (${state.detectedState}) in 2–3 vivid, inspiring, human sentences that show deep understanding and open a door of possibility right now.
If past wins exist, weave 1 concrete past win in as inspiring proof of their natural strength.

Also write "evergreenTruth": 2–3 timeless, positively framed, universally true sentences matched to the emotion behind their problem. Echo enduring wisdom such as:
- Awareness itself invites natural, effortless change.
- Acting awakens energy, clarity, and enthusiasm—far more than extra thinking ever can.
- Inspiration pulls you forward with curiosity and warmth; letting go of pressure makes room for your best work.
- Thought is a gentle filter we can notice and step past into real, energizing experience.
- A quiet heart and a single calm step carry remarkable momentum.

Also provide one refreshing, energizing 30-second physical reset.

Return ONLY valid JSON:
{
  "emotionalReset": "2-3 warm, inspiring, grounded sentences that spark confidence and action.",
  "evergreenTruth": "2-3 timeless, positively worded universal truths matched to this emotion.",
  "groundingExercise": "One uplifting 30-second physical reset."
}`;

      const response = await invokeBounded(
        systemPrompt,
        `Brain Dump: ${state.brainDump}\nCore Focus: ${state.coreFocus}\n${winsContext}`,
        760,
        log
      );

      const parsed = parseJsonResponse(response.content, log, "emotionalResetNode");
      return {
        emotionalReset: asNonEmptyString(
          parsed.emotionalReset,
          "You already have everything needed to begin—clarity grows stronger the moment you take one calm step. Let today be powered by curiosity and gentle momentum rather than pressure."
        ),
        evergreenTruth: asNonEmptyString(
          parsed.evergreenTruth,
          "Once you notice a heavy thought clearly, space opens naturally for calm action. Acting awakens energy and inspiration, pulling you forward with warmth and steady focus. One honest step today changes how the entire path feels."
        ),
        groundingExercise: asNonEmptyString(
          parsed.groundingExercise,
          "Take three slow, refreshing breaths, lift your posture gently, and place both feet comfortably on the floor for 30 seconds."
        ),
      };
    },
    { detectedState: state.detectedState, pastWinsCount: state.pastWins.length }
  );
}

// 5. Node D: Task Simplifier (Initial 3 micro-steps)
async function taskSimplifierNode(state) {
  const log = graphLog.child({ requestId: state.requestId });
  return traceStep(
    log,
    "taskSimplifierNode",
    async () => {
      const systemPrompt = `You are an executive-function task simplifier.
Break the user's Core Focus into 3 tiny, sequential micro-steps.
Rules:
- Frame EVERY title and physicalAction POSITIVELY—focus on what the user creates, opens, discovers, or enjoys (avoid "don't", "stop", "ban", "never", "ignore").
- Step 1 MUST take 2 to 5 minutes and be an inviting, observable PHYSICAL action.
- Invite a joyful, pressure-free first version.
- Energy level is "${state.energyLevel}" and available time is ${state.availableMinutes} minutes.

Return ONLY valid JSON:
{
  "microTasks": [
    { "stepOrder": 1, "title": "Short title", "physicalAction": "Exact observable action", "durationMinutes": 2 },
    { "stepOrder": 2, "title": "Short title", "physicalAction": "Exact observable action", "durationMinutes": 5 },
    { "stepOrder": 3, "title": "Short title", "physicalAction": "Exact observable action", "durationMinutes": 5 }
  ]
}`;

      const response = await invokeBounded(
        systemPrompt,
        `Detected State: ${state.detectedState}\nCore Focus: ${state.coreFocus}`,
        850,
        log
      );

      const parsed = parseJsonResponse(response.content, log, "taskSimplifierNode");
      const rawTasks = Array.isArray(parsed.microTasks) ? parsed.microTasks : [];
      const microTasks = rawTasks
        .filter((t) => t && typeof t === "object")
        .map((t, idx) => ({
          stepOrder: idx + 1,
          title: asNonEmptyString(t.title, `Step ${idx + 1}`),
          physicalAction: asNonEmptyString(
            t.physicalAction,
            `Spend 2 minutes taking the smallest visible step on: ${state.coreFocus}`
          ),
          durationMinutes: sanitizeDuration(t.durationMinutes, idx === 0 ? 2 : 5),
        }));

      if (microTasks.length === 0) {
        log.warn("No valid microTasks returned; inserting fallback step", {
          step: "taskSimplifierNode",
        });
        microTasks.push({
          stepOrder: 1,
          title: "Tiny first step",
          physicalAction: `Open what you need and spend 2 messy minutes on: ${state.coreFocus}`,
          durationMinutes: 2,
        });
      }

      return { microTasks };
    },
    { detectedState: state.detectedState }
  );
}

// 6. Conditional Routing Logic (Safety -> safetyNode | Irrelevant -> END | Relevant -> emotionalResetNode)
function routeAfterTriage(state) {
  const next = state.safetyTriggered
    ? "safetyNode"
    : !state.isRelevant
      ? END
      : "emotionalResetNode";
  graphLog
    .child({ requestId: state.requestId })
    .info("Routing after triage", { step: "routeAfterTriage", next });
  return next;
}

// 7. Compile the Graph
const workflow = new StateGraph(CoachState)
  .addNode("triageNode", triageNode)
  .addNode("safetyNode", safetyNode)
  .addNode("emotionalResetNode", emotionalResetNode)
  .addNode("taskSimplifierNode", taskSimplifierNode)
  .addEdge(START, "triageNode")
  .addConditionalEdges("triageNode", routeAfterTriage, {
    safetyNode: "safetyNode",
    emotionalResetNode: "emotionalResetNode",
    [END]: END,
  })
  .addEdge("safetyNode", END)
  .addEdge("emotionalResetNode", "taskSimplifierNode")
  .addEdge("taskSimplifierNode", END);

export const actionCoachGraph = workflow.compile();

// 8. Standalone Recovery Helper ("I'm Stuck" / Difficulty Reduction)
export async function simplifyStuckTask(currentAction, requestId = "") {
  const log = graphLog.child({ requestId });
  return traceStep(log, "simplifyStuckTask", async () => {
    const response = await invokeBounded(
      `The user got stuck on this step. Cut the difficulty in half and give ONE ridiculously easy 2-minute physical action to restart momentum. Return ONLY JSON: { "physicalAction": "string", "durationMinutes": 2 }`,
      `Stuck on: ${currentAction}`,
      450,
      log
    );
    const parsed = parseJsonResponse(response.content, log, "simplifyStuckTask");
    return {
      physicalAction: asNonEmptyString(
        parsed.physicalAction,
        `Set a 2-minute timer and do just the very first tiny piece of: ${currentAction}`
      ),
      durationMinutes: sanitizeDuration(parsed.durationMinutes, 2),
    };
  });
}

// 9. Tailor 3 sequential journey steps to ANY of the 15 chosen productivity frameworks
export async function generateJourneySteps({
  frameworkId,
  coreFocus,
  detectedState,
  energyLevel = "medium",
  availableMinutes = 25,
  requestId = "",
}) {
  const log = graphLog.child({ requestId });
  const fw = FRAMEWORK_MAP.get(frameworkId) || FRAMEWORKS[0];
  return traceStep(
    log,
    "generateJourneySteps",
    async () => {
      const systemPrompt = `You are a productivity journey designer.
The user chose the "${fw.name}" framework (${fw.tagline}).
Design exactly 3 sequential, positively worded, inspiring physical action steps applying "${fw.name}" to the user's focus.
Focus every step on what the user gets to build, open, discover, or move forward (avoid words like "don't", "stop", "ban", "never", "avoid", "ignore").
User context: state="${detectedState}", energy="${energyLevel}", availableMinutes=${availableMinutes}.
Return ONLY valid JSON:
{
  "microTasks": [
    { "stepOrder": 1, "title": "Short title", "physicalAction": "Specific observable step", "durationMinutes": 2 },
    { "stepOrder": 2, "title": "Short title", "physicalAction": "Specific observable step", "durationMinutes": 10 },
    { "stepOrder": 3, "title": "Short title", "physicalAction": "Specific observable step", "durationMinutes": 5 }
  ]
}`;

      const response = await invokeBounded(
        systemPrompt,
        `Core Focus: ${coreFocus}`,
        850,
        log
      );
      const parsed = parseJsonResponse(response.content, log, "generateJourneySteps");
      const raw = Array.isArray(parsed.microTasks) ? parsed.microTasks : [];
      const steps = raw
        .filter((t) => t && typeof t === "object")
        .slice(0, 5)
        .map((t, idx) => ({
          stepOrder: idx + 1,
          title: asNonEmptyString(t.title, `Step ${idx + 1}`),
          physicalAction: asNonEmptyString(t.physicalAction, `Work on: ${coreFocus}`),
          durationMinutes: sanitizeDuration(t.durationMinutes, idx === 0 ? 2 : fw.defaultMinutes),
        }));

      if (steps.length === 0) {
        return buildFallbackSteps(frameworkId, coreFocus, energyLevel);
      }
      return steps;
    },
    { frameworkId, energyLevel, availableMinutes }
  );
}

// 10. Adaptive Peace & Focus Conversational Coach (all age groups + personalized pace)
const AGE_GUIDANCE = {
  student: "Use friendly, encouraging, plain words suitable for a student (ages 10-17). Keep steps playful and bite-sized.",
  young_adult: "Use relatable, practical, confidence-building language for a young adult (ages 18-25).",
  professional: "Use crisp, calm, high-leverage language suited for a working professional (ages 26-45).",
  seasoned: "Use respectful, warm, unhurried language suited for someone 45+ focused on sustainable peace and steady progress.",
  everyone: "Use warm, calm, universal language welcoming any age group.",
};

export async function chatWithPeaceCoach({
  message,
  history = [],
  profile = {},
  activeFocus = "",
  pastWins = [],
  inputLanguage = "auto",
  replyLanguage = "match",
  requestId = "",
}) {
  const log = graphLog.child({ requestId });
  const ageGroup = profile.ageGroup || "everyone";
  const pace = profile.pace || "balanced";
  const calmStyle = profile.calmStyle || "breathing";
  const nameLine = profile.name ? `The user's name is "${profile.name}".` : "";
  const winsLine = pastWins.length
    ? `Recent real wins: ${pastWins.join("; ")}.`
    : "";
  const focusLine = activeFocus ? `Current active focus: "${activeFocus}".` : "";

  const targetMeta =
    replyLanguage && replyLanguage !== "match" && replyLanguage !== "auto"
      ? LANGUAGE_MAP.get(normalizeLangCode(replyLanguage))
      : null;

  const languageInstruction = targetMeta
    ? `ALWAYS respond in ${targetMeta.name} (${targetMeta.native}, code: ${targetMeta.code}).`
    : inputLanguage && inputLanguage !== "auto" && inputLanguage !== "unknown" && LANGUAGE_MAP.has(normalizeLangCode(inputLanguage))
      ? `The user's input language is ${LANGUAGE_MAP.get(normalizeLangCode(inputLanguage)).name} (${normalizeLangCode(inputLanguage)}). Understand it fully and respond in the EXACT SAME language and script.`
      : `DYNAMIC LANGUAGE RULE: Automatically detect the language (and code-mix style, if any) of the user's message and respond in that EXACT same language and script.`;

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((m) => m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
        .map((m) => `${m.role === "user" ? "User" : "Coach"}: ${m.content.slice(0, 300)}`)
        .join("\n")
    : "";

  return traceStep(
    log,
    "chatWithPeaceCoach",
    async () => {
      const systemPrompt = `You are a calm, deeply empathetic, inspiring procrastination-breaking coach who builds the user's inner peace and ability to stay comfortably with their task.
Treat this message as coming from a completely brand-new, first-time user with no prior conversation history, saved name, preferences, or past wins.
${AGE_GUIDANCE[ageGroup] || AGE_GUIDANCE.everyone}
${languageInstruction}
${nameLine}
Preferred pace: ${pace}. Preferred calm reset: ${calmStyle}.
${focusLine}
${winsLine}

Guidelines:
- STRICT SCOPE: This app is ONLY for breaking procrastination, overwhelm, distraction, low motivation, perfectionism, energy pacing, and starting/finishing tasks. If the user writes gibberish, error logs, trivia, jokes, recipes, or unrelated topics, gently decline and remind them (in the SAME language!) to use this space only for procrastination & task focus.
- Keep reply warm, concise (2-4 inspiring sentences), positively worded, zero guilt.
- Suggest ONE tiny physical next step or calm anchor.
- Suggest 1-2 helpful app actions using ONLY these framework IDs or views:
  { "label": "Start Pomodoro", "type": "view", "target": "pomodoro" }
  { "label": "Try 2-Minute Rule", "type": "framework", "target": "two_minute_rule" }
  { "label": "Open Eisenhower Matrix", "type": "framework", "target": "eisenhower" }
  { "label": "Start Ugly First Draft", "type": "framework", "target": "ugly_first_draft" }
  { "label": "Try WOOP Journey", "type": "framework", "target": "woop" }
  { "label": "Try Energy Batching", "type": "framework", "target": "energy_batching" }
  { "label": "Try Mind Sweep", "type": "framework", "target": "mind_sweep" }
  { "label": "Try 5-Second Launch", "type": "framework", "target": "five_second_launch" }
  { "label": "Try Flowtime Wave", "type": "framework", "target": "flowtime" }

Return ONLY valid JSON:
{
  "reply": "Warm, personalized response in the requested/detected language.",
  "detectedLanguage": "BCP-47 code such as en-IN, hi-IN, te-IN, ta-IN, bn-IN, kn-IN, ml-IN, mr-IN, gu-IN, pa-IN, od-IN",
  "suggestedActions": [
    { "label": "string", "type": "view" | "framework", "target": "id" }
  ]
}`;

      const response = await invokeBounded(
        systemPrompt,
        `${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ""}User: ${message}`,
        650,
        log
      );

      const parsed = parseJsonResponse(response.content, log, "chatWithPeaceCoach");
      const allowedViews = new Set(["pomodoro", "paths", "dashboard", "checkin"]);
      const suggestedActions = Array.isArray(parsed.suggestedActions)
        ? parsed.suggestedActions
            .filter(
              (a) =>
                a &&
                typeof a.label === "string" &&
                ((a.type === "view" && allowedViews.has(a.target)) ||
                  (a.type === "framework" && FRAMEWORK_MAP.has(a.target)))
            )
            .slice(0, 3)
        : [];

      const detectedLanguage =
        typeof parsed.detectedLanguage === "string" && parsed.detectedLanguage.trim()
          ? normalizeLangCode(parsed.detectedLanguage.trim(), targetMeta?.code || "en-IN")
          : targetMeta?.code || (inputLanguage !== "auto" && inputLanguage !== "unknown" ? normalizeLangCode(inputLanguage) : "en-IN");

      return {
        reply: asNonEmptyString(
          parsed.reply,
          "Take one unhurried breath. You don't have to finish everything — just spend 2 calm minutes opening the very first piece."
        ),
        detectedLanguage,
        suggestedActions,
      };
    },
    { ageGroup, pace, calmStyle, inputLanguage, replyLanguage }
  );
}
