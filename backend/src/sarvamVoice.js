import { createLogger, traceStep } from "./logger.js";
import { createTtlCache } from "./sarvamCache.js";
import {
  LANGUAGE_MAP,
  STT_MODES,
  normalizeLangCode,
} from "./languages.js";

const voiceLog = createLogger("sarvam-voice");
const SARVAM_BASE = "https://api.sarvam.ai";
const REQUEST_TIMEOUT_MS = 25_000;

// In-memory LRU+TTL caches to eliminate duplicate billing for identical requests
const ttsCache = createTtlCache({ maxEntries: 60, ttlMs: 30 * 60 * 1000 });
const translateCache = createTtlCache({ maxEntries: 120, ttlMs: 60 * 60 * 1000 });
const transformCache = createTtlCache({ maxEntries: 80, ttlMs: 30 * 60 * 1000 });

function getApiKey() {
  return process.env.SARVAM_API_KEY || "";
}

function normalizeText(raw, maxLen) {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function makeSarvamError(status, payload, fallbackMessage) {
  const errMsg =
    payload?.error?.message ||
    payload?.message ||
    fallbackMessage ||
    `Sarvam API returned HTTP ${status}`;
  const err = new Error(errMsg);
  err.status = status;
  err.code =
    payload?.error?.code ||
    (status === 403 || status === 401 ? "invalid_api_key_error" : "sarvam_error");
  err.requestId = payload?.error?.request_id || payload?.request_id;
  return err;
}

async function parseResponseJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 300) };
  }
}

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/mpeg3",
  "audio/x-mpeg-3",
  "audio/x-mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/pcm_s16le",
  "audio/l16",
  "audio/raw",
  "application/octet-stream",
  "audio/aac",
  "audio/x-aac",
  "audio/aiff",
  "audio/x-aiff",
  "audio/ogg",
  "audio/opus",
  "audio/flac",
  "audio/x-flac",
  "audio/mp4",
  "audio/x-m4a",
  "audio/amr",
  "audio/x-ms-wma",
  "audio/webm",
  "video/webm",
]);

const EXT_TO_AUDIO_MIME = {
  mp3: "audio/mpeg",
  mpeg: "audio/mpeg",
  wav: "audio/wav",
  wave: "audio/wav",
  aac: "audio/aac",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/opus",
  flac: "audio/flac",
  mp4: "audio/mp4",
  m4a: "audio/mp4",
  amr: "audio/amr",
  wma: "audio/x-ms-wma",
  webm: "audio/webm",
};

/**
 * Strip codec/charset parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm")
 * and guarantee a Sarvam-accepted MIME type for every browser and upload format.
 */
function normalizeAudioMime(rawMime, filename = "recording.webm") {
  const base = String(rawMime || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  const aliasMap = {
    "audio/m4a": "audio/mp4",
    "audio/mp4a-latm": "audio/mp4",
    "audio/x-webm": "audio/webm",
    "audio/x-ogg": "audio/ogg",
    "audio/vorbis": "audio/ogg",
    "audio/x-opus": "audio/opus",
    "audio/mp3-vbr": "audio/mpeg",
    "video/mp4": "audio/mp4",
    "video/ogg": "audio/ogg",
  };

  const mapped = aliasMap[base] || base;
  if (ALLOWED_AUDIO_MIMES.has(mapped)) return mapped;

  const extMatch = String(filename || "").toLowerCase().match(/\.([a-z0-9]+)$/);
  if (extMatch && EXT_TO_AUDIO_MIME[extMatch[1]]) {
    return EXT_TO_AUDIO_MIME[extMatch[1]];
  }
  return "application/octet-stream";
}

function normalizeAudioFilename(rawName, normalizedMime) {
  const clean = String(rawName || "").trim();
  if (clean && /\.[a-z0-9]+$/i.test(clean)) return clean;
  const mimeToExt = {
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/wave": "wav",
    "audio/ogg": "ogg",
    "audio/opus": "opus",
    "audio/flac": "flac",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
    "audio/webm": "webm",
    "video/webm": "webm",
  };
  return `recording.${mimeToExt[normalizedMime] || "webm"}`;
}

/**
 * 1. Speech-to-Text using Sarvam's flagship model: saaras:v4
 */
export async function transcribeAudio({
  audioBase64,
  mimeType = "audio/webm",
  filename = "recording.webm",
  languageCode = "unknown",
  mode = "transcribe",
  model = "saaras:v4",
  requestId = "",
}) {
  const log = voiceLog.child({ requestId });
  const safeMimeType = normalizeAudioMime(mimeType, filename);
  const safeFilename = normalizeAudioFilename(filename, safeMimeType);

  return traceStep(
    log,
    "sarvam_stt",
    async () => {
      const apiKey = getApiKey();
      if (!apiKey) throw makeSarvamError(401, null, "SARVAM_API_KEY is missing.");

      const buffer = Buffer.from(audioBase64, "base64");
      if (!buffer.length) {
        const err = new Error("Audio recording is empty.");
        err.status = 400;
        throw err;
      }

      const safeMode = STT_MODES.includes(mode) ? mode : "transcribe";
      const form = new FormData();
      form.append("file", new Blob([buffer], { type: safeMimeType }), safeFilename);
      form.append("model", model);
      form.append("mode", safeMode);
      if (languageCode && languageCode !== "auto" && languageCode !== "unknown") {
        form.append("language_code", normalizeLangCode(languageCode));
      }

      const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
        method: "POST",
        headers: { "api-subscription-key": apiKey },
        body: form,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const payload = await parseResponseJson(res);
      if (!res.ok) {
        throw makeSarvamError(res.status, payload, "Speech-to-text request failed.");
      }

      return {
        transcript: payload.transcript || "",
        languageCode: payload.language_code || languageCode || "unknown",
        model,
        mode: safeMode,
      };
    },
    { model, mode, languageCode, rawMimeType: mimeType, mimeType: safeMimeType, filename: safeFilename }
  );
}

/**
 * 2. Text-to-Speech using Sarvam's flagship model: bulbul:v4-flash (with bulbul:v3 option)
 * Cached by (model, languageCode, speaker, codec, normalizedText) to save tokens!
 */
export async function synthesizeSpeech({
  text,
  languageCode = "en-IN",
  model = "bulbul:v4-flash",
  speaker = "",
  codec = "wav",
  requestId = "",
}) {
  const log = voiceLog.child({ requestId });
  const cleanText = normalizeText(text, 2500);
  const normCode = normalizeLangCode(languageCode, "en-IN");
  const langMeta = LANGUAGE_MAP.get(normCode);
  const safeModel = model === "bulbul:v3" ? "bulbul:v3" : "bulbul:v4-flash";
  const safeSpeaker =
    speaker && speaker.trim()
      ? speaker.trim()
      : safeModel === "bulbul:v4-flash"
        ? "shubh_enhi_ads"
        : "shubh";

  const cacheKey = ["tts", safeModel, normCode, safeSpeaker, codec, cleanText];
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    log.info("TTS served from cache (0 Sarvam tokens used)", {
      step: "sarvam_tts_cache_hit",
      languageCode: normCode,
      textLength: cleanText.length,
    });
    return { ...cached, cached: true };
  }

  return traceStep(
    log,
    "sarvam_tts",
    async () => {
      const apiKey = getApiKey();
      if (!apiKey) throw makeSarvamError(401, null, "SARVAM_API_KEY is missing.");

      if (!langMeta?.ttsCode) {
        const err = new Error(
          `Sarvam Bulbul TTS supports the 11 core languages (EN, HI, BN, TA, TE, KN, ML, MR, GU, PA, OD). "${langMeta?.name || normCode}" is supported for STT & Text-to-Text translation.`
        );
        err.status = 400;
        throw err;
      }

      const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify({
          text: cleanText,
          language_code: langMeta.ttsCode,
          model: safeModel,
          speaker: safeSpeaker,
          output_audio_codec: codec,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const payload = await parseResponseJson(res);
      if (!res.ok) {
        throw makeSarvamError(res.status, payload, "Text-to-speech request failed.");
      }

      const audioBase64 = Array.isArray(payload.audios) ? payload.audios[0] : "";
      if (!audioBase64) {
        throw makeSarvamError(502, payload, "No audio returned by Sarvam TTS.");
      }

      const result = {
        audioBase64,
        mimeType: codec === "mp3" ? "audio/mpeg" : "audio/wav",
        languageCode: normCode,
        model: safeModel,
        speaker: safeSpeaker,
        cached: false,
      };
      ttsCache.set(cacheKey, result);
      return result;
    },
    { model: safeModel, languageCode: normCode, textLength: cleanText.length }
  );
}

/**
 * Lightweight zero-token script detector for auto-source selection on sarvam-translate:v1
 * (which requires an explicit source_language_code rather than "auto").
 */
function detectScriptLanguage(text) {
  const s = String(text || "");
  if (/[\u0C00-\u0C7F]/.test(s)) return "te-IN";
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta-IN";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn-IN";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml-IN";
  if (/[\u0980-\u09FF]/.test(s)) return "bn-IN";
  if (/[\u0A80-\u0AFF]/.test(s)) return "gu-IN";
  if (/[\u0A00-\u0A7F]/.test(s)) return "pa-IN";
  if (/[\u0B00-\u0B7F]/.test(s)) return "od-IN";
  if (/[\u0600-\u06FF]/.test(s)) return "ur-IN";
  if (/[\u1C50-\u1C7F]/.test(s)) return "sat-IN";
  if (/[\u0900-\u097F]/.test(s)) return "hi-IN";
  return "en-IN";
}

/**
 * 3. Text-to-Text Translation (sarvam-translate:v1 / mayura:v1) — cached!
 * Gracefully returns original text (unchanged: true) when source === target instead of throwing HTTP 400.
 */
export async function translateText({
  text,
  sourceLanguage = "auto",
  targetLanguage = "hi-IN",
  mode = "formal",
  model = "",
  requestId = "",
}) {
  const log = voiceLog.child({ requestId });
  const cleanText = normalizeText(text, 2000);
  const normTarget = normalizeLangCode(targetLanguage, "hi-IN");
  const targetMeta = LANGUAGE_MAP.get(normTarget);
  const normSource =
    !sourceLanguage || sourceLanguage === "auto" || sourceLanguage === "unknown"
      ? "auto"
      : normalizeLangCode(sourceLanguage, "en-IN");

  // Short-circuit identical source & target (0 Sarvam tokens, no 400 error!)
  if (normSource !== "auto" && normSource === normTarget) {
    return {
      translatedText: cleanText,
      sourceLanguageCode: normSource,
      targetLanguageCode: normTarget,
      model: "identity",
      cached: false,
      unchanged: true,
    };
  }

  const sourceMeta = normSource === "auto" ? null : LANGUAGE_MAP.get(normSource);
  const bothCore =
    (normSource === "auto" || sourceMeta?.core11) && Boolean(targetMeta?.core11);
  const chosenModel =
    model === "mayura:v1" && bothCore
      ? "mayura:v1"
      : model === "sarvam-translate:v1"
        ? "sarvam-translate:v1"
        : bothCore && normSource === "auto"
          ? "mayura:v1"
          : "sarvam-translate:v1";

  let effectiveSource = normSource;
  if (chosenModel === "sarvam-translate:v1" && normSource === "auto") {
    effectiveSource = detectScriptLanguage(cleanText);
    if (effectiveSource === normTarget) {
      return {
        translatedText: cleanText,
        sourceLanguageCode: effectiveSource,
        targetLanguageCode: normTarget,
        model: "identity",
        cached: false,
        unchanged: true,
      };
    }
  }

  const cacheKey = ["tr", chosenModel, effectiveSource, normTarget, mode, cleanText];
  const cached = translateCache.get(cacheKey);
  if (cached) {
    log.info("Translation served from cache (0 Sarvam tokens used)", {
      step: "sarvam_translate_cache_hit",
    });
    return { ...cached, cached: true };
  }

  return traceStep(
    log,
    "sarvam_translate",
    async () => {
      const apiKey = getApiKey();
      if (!apiKey) throw makeSarvamError(401, null, "SARVAM_API_KEY is missing.");

      const body = {
        input: cleanText,
        source_language_code: effectiveSource,
        target_language_code: normTarget,
        model: chosenModel,
        ...(chosenModel === "mayura:v1" ? { mode } : {}),
      };

      const res = await fetch(`${SARVAM_BASE}/translate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const payload = await parseResponseJson(res);
      if (!res.ok) {
        const msg = String(payload?.error?.message || payload?.message || "");
        if (res.status === 400 && /same|must be different/i.test(msg)) {
          return {
            translatedText: cleanText,
            sourceLanguageCode: normTarget,
            targetLanguageCode: normTarget,
            model: chosenModel,
            cached: false,
            unchanged: true,
          };
        }
        throw makeSarvamError(res.status, payload, "Translation request failed.");
      }

      const result = {
        translatedText: payload.translated_text || "",
        sourceLanguageCode: payload.source_language_code || effectiveSource,
        targetLanguageCode: normTarget,
        model: chosenModel,
        cached: false,
        unchanged: false,
      };
      translateCache.set(cacheKey, result);
      return result;
    },
    { sourceLanguage: effectiveSource, targetLanguage: normTarget, mode }
  );
}

/**
 * 4. Text-to-Text AI Transform (sarvam-105b) — cached + max_tokens capped!
 */
export async function transformTextWithLLM({
  text,
  task = "polish",
  targetLanguage = "en-IN",
  requestId = "",
}) {
  const log = voiceLog.child({ requestId });
  const cleanText = normalizeText(text, 3200);
  const normTarget = normalizeLangCode(targetLanguage);
  const langName = LANGUAGE_MAP.get(normTarget)?.name || "English";
  const model = process.env.SARVAM_MODEL || "sarvam-105b";

  const cacheKey = ["tx", model, task, normTarget, cleanText];
  const cached = transformCache.get(cacheKey);
  if (cached) {
    log.info("Text transform served from cache (0 Sarvam tokens used)", {
      step: "sarvam_transform_cache_hit",
    });
    return { ...cached, cached: true };
  }

  const instructions = {
    polish: `Improve grammar & clarity concisely. Reply in ${langName}.`,
    summarize: `Summarize in 2-4 concise sentences. Reply in ${langName}.`,
    action_items: `Extract tiny 2-15 min actionable bullet points. Reply in ${langName}.`,
    calm_rewrite: `Rewrite gently with calm, clear focus (no toxic positivity). Reply in ${langName}.`,
    study_notes: `Format as concise bulleted study notes with key takeaways. Reply in ${langName}.`,
  };

  return traceStep(
    log,
    "sarvam_text_transform",
    async () => {
      const apiKey = getApiKey();
      if (!apiKey) throw makeSarvamError(401, null, "SARVAM_API_KEY is missing.");

      const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          reasoning_effort: "none",
          max_tokens: 700,
          messages: [
            {
              role: "system",
              content: `Multilingual productivity assistant. ${
                instructions[task] || instructions.polish
              } Return only the result.`,
            },
            { role: "user", content: cleanText },
          ],
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const payload = await parseResponseJson(res);
      if (!res.ok) {
        throw makeSarvamError(res.status, payload, "Text transformation failed.");
      }

      const result = {
        outputText: payload?.choices?.[0]?.message?.content?.trim() || "",
        task,
        languageCode: normTarget,
        model,
        cached: false,
      };
      transformCache.set(cacheKey, result);
      return result;
    },
    { task, targetLanguage: normTarget, model }
  );
}
