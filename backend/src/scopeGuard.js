const SCOPE_EXAMPLES = [
  "I keep putting off my report because I don't know where to begin.",
  "I feel overwhelmed by too many tasks and keep checking my phone.",
  "I'm delaying studying because I'm afraid of failing the exam.",
];

export const SCOPE_REDIRECT_MESSAGE =
  "I'm your Procrastination & Focus Coach — I can only help with starting tasks, overwhelm, focus blocks, overthinking, perfectionism, or low motivation. Please share a real task or feeling that's holding you back from starting.";

const UUID_OR_REF = /\[ref:\s*[0-9a-f-]{8,}\]/i;
const ERROR_PATTERNS =
  /(could not apply productivity framework|internal server error|route not found|prismaclient|syntaxerror|typeerror|statuscode|stack trace|at async )/i;
const CLEAR_PROCRASTINATION_WORDS =
  /\b(start|begin|delay|procrastinat|overwhelm|stuck|focus|distract|phone|scroll|study|exam|homework|work|task|project|report|write|code|read|finish|deadline|tired|exhaust|afraid|fear|fail|perfect|overthink|motivat|lazy|anxious|stress|plan|habit|goal|routine|inbox|email|clean|exercise|gym|prep|present|meeting|slide|job|resume|career|boss)\b/i;

/**
 * Fast, zero-token relevance pre-check for Check-In brain dumps and Peace Coach Chat.
 * Blocks error logs, stack traces, gibberish, and clearly empty/unrelated noise
 * before spending any Sarvam API tokens.
 */
export function checkInputRelevance(rawText, { mode = "checkin" } = {}) {
  const text = String(rawText || "").replace(/\s+/g, " ").trim();

  if (!text) {
    return {
      ok: false,
      reason: "empty",
      message:
        mode === "checkin"
          ? "Please share what task or feeling is stopping you from starting."
          : "Please share what's on your mind about starting or staying focused.",
      examples: SCOPE_EXAMPLES,
    };
  }

  // Catch accidentally pasted error messages / ref IDs / stack traces
  if (UUID_OR_REF.test(text) || ERROR_PATTERNS.test(text)) {
    return {
      ok: false,
      reason: "error_text_pasted",
      message:
        "It looks like you pasted an app error message instead of a task. " +
        SCOPE_REDIRECT_MESSAGE,
      examples: SCOPE_EXAMPLES,
    };
  }

  // Catch pure numbers/symbols (supports all Indic scripts + Urdu + Santali Ol Chiki + Latin)
  const lettersOnly = text.replace(/[^a-zA-Z\u0600-\u06FF\u0900-\u0DFF\u1C50-\u1C7F]/g, "");
  if (lettersOnly.length < 2) {
    return {
      ok: false,
      reason: "too_short",
      message:
        "That's too short to understand what's blocking you. " +
        SCOPE_REDIRECT_MESSAGE,
      examples: SCOPE_EXAMPLES,
    };
  }

  const words = text.split(" ").filter(Boolean);
  const hasNonLatin = /[\u0600-\u06FF\u0900-\u0DFF\u1C50-\u1C7F]/.test(text);

  // Catch keyboard mashing / gibberish (only on Latin short strings — never block valid Indic words)
  if (!hasNonLatin && words.length <= 2 && !CLEAR_PROCRASTINATION_WORDS.test(text)) {
    const looksLikeMash =
      /(.)\1{3,}/i.test(text) ||
      (/[a-z]{7,}/i.test(text) && !/[aeiouy]/i.test(text)) ||
      /^(asdf|qwer|zxcv|hjkl|test|testing|hi|hey|hello|yo|ok|okay|lol|bruh|xyz|abc)+$/i.test(
        lettersOnly
      );
    if (looksLikeMash || (mode === "checkin" && words.length < 2)) {
      return {
        ok: false,
        reason: "gibberish_or_greeting",
        message: SCOPE_REDIRECT_MESSAGE,
        examples: SCOPE_EXAMPLES,
      };
    }
  }

  // For Brain Dump check-in, require at least 2 meaningful words unless it's a clear keyword
  if (mode === "checkin" && words.length < 2 && !CLEAR_PROCRASTINATION_WORDS.test(text)) {
    return {
      ok: false,
      reason: "too_vague",
      message:
        "Please add a little more detail about the task you're putting off. " +
        SCOPE_REDIRECT_MESSAGE,
      examples: SCOPE_EXAMPLES,
    };
  }

  return { ok: true };
}

export { SCOPE_EXAMPLES };
