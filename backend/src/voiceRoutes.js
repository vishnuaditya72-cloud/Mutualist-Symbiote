import express from "express";
import { prisma } from "./db.js";
import { traceStep } from "./logger.js";
import {
  SARVAM_LANGUAGES,
  TTS_SPEAKERS_V4,
  TTS_SPEAKERS_V3,
  STT_MODES,
  LANGUAGE_MAP,
  normalizeLangCode,
} from "./languages.js";
import {
  transcribeAudio,
  synthesizeSpeech,
  translateText,
  transformTextWithLLM,
} from "./sarvamVoice.js";

function parsePositiveInt(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function handleSarvamError(req, res, err, step, fallbackMsg) {
  req.log.error(fallbackMsg, { step, err });
  const isAuth =
    err?.status === 401 ||
    err?.status === 403 ||
    err?.code === "invalid_api_key_error";
  const status = isAuth ? 502 : err?.status >= 400 && err?.status < 600 ? err.status : 500;
  return res.status(status).json({
    error: isAuth
      ? "Sarvam API key was rejected (403). Update SARVAM_API_KEY in backend/.env and restart the server."
      : err?.message || fallbackMsg,
    sarvamCode: err?.code,
    requestId: req.requestId,
  });
}

export function createVoiceAndNotesRouter({ voiceLimiter }) {
  const router = express.Router();

  // Larger JSON body ONLY for audio base64 uploads on voice endpoints
  const voiceJson = express.json({ limit: "15mb" });

  // 1. Metadata: all 23 supported languages, speakers & flagship models
  router.get("/voice/config", (req, res) => {
    res.json({
      languages: SARVAM_LANGUAGES,
      sttModes: STT_MODES,
      models: {
        stt: "saaras:v4",
        tts: "bulbul:v4-flash",
        ttsFallback: "bulbul:v3",
        translateAll: "sarvam-translate:v1",
        translateCore: "mayura:v1",
        llm: process.env.SARVAM_MODEL || "sarvam-105b",
      },
      speakers: {
        "bulbul:v4-flash": TTS_SPEAKERS_V4,
        "bulbul:v3": TTS_SPEAKERS_V3,
      },
      requestId: req.requestId,
    });
  });

  // 2. Notes CRUD (MySQL via Prisma)
  router.get("/notes", async (req, res) => {
    try {
      const notes = await traceStep(req.log, "db_list_notes", () =>
        prisma.note.findMany({
          orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
          take: 100,
        })
      );
      res.json({ notes, requestId: req.requestId });
    } catch (err) {
      req.log.error("Failed listing notes", { step: "notes_list", err });
      res.status(500).json({ error: "Could not load notes.", requestId: req.requestId });
    }
  });

  router.post("/notes", async (req, res) => {
    try {
      const { title, content = "", languageCode = "en-IN", tags = "", pinned = false } =
        req.body || {};
      const safeTitle =
        typeof title === "string" && title.trim()
          ? title.trim().slice(0, 180)
          : "Untitled Note";
      const safeContent = typeof content === "string" ? content.slice(0, 50000) : "";

      const note = await traceStep(req.log, "db_create_note", () =>
        prisma.note.create({
          data: {
            title: safeTitle,
            content: safeContent,
            languageCode: normalizeLangCode(languageCode),
            tags: typeof tags === "string" ? tags.slice(0, 240) : null,
            pinned: Boolean(pinned),
          },
        })
      );
      res.status(201).json({ note, requestId: req.requestId });
    } catch (err) {
      req.log.error("Failed creating note", { step: "note_create", err });
      res.status(500).json({ error: "Could not save note.", requestId: req.requestId });
    }
  });

  router.patch("/notes/:id", async (req, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) return res.status(400).json({ error: "Invalid note ID.", requestId: req.requestId });

      const { title, content, languageCode, tags, pinned } = req.body || {};
      const data = {};
      if (typeof title === "string") data.title = title.trim().slice(0, 180) || "Untitled Note";
      if (typeof content === "string") data.content = content.slice(0, 50000);
      if (typeof languageCode === "string") data.languageCode = normalizeLangCode(languageCode);
      if (typeof tags === "string") data.tags = tags.slice(0, 240);
      if (typeof pinned === "boolean") data.pinned = pinned;

      const note = await traceStep(
        req.log,
        "db_update_note",
        () => prisma.note.update({ where: { id }, data }),
        { noteId: id }
      );
      res.json({ note, requestId: req.requestId });
    } catch (err) {
      req.log.error("Failed updating note", { step: "note_update", err });
      res.status(err?.code === "P2025" ? 404 : 500).json({
        error: err?.code === "P2025" ? "Note not found." : "Could not update note.",
        requestId: req.requestId,
      });
    }
  });

  router.delete("/notes/:id", async (req, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) return res.status(400).json({ error: "Invalid note ID.", requestId: req.requestId });

      await traceStep(
        req.log,
        "db_delete_note",
        () => prisma.note.delete({ where: { id } }),
        { noteId: id }
      );
      res.status(204).end();
    } catch (err) {
      req.log.error("Failed deleting note", { step: "note_delete", err });
      res.status(err?.code === "P2025" ? 404 : 500).json({
        error: err?.code === "P2025" ? "Note not found." : "Could not delete note.",
        requestId: req.requestId,
      });
    }
  });

  // 3. Speech-to-Text (saaras:v4)
  router.post("/voice/stt", voiceJson, voiceLimiter, async (req, res) => {
    try {
      const {
        audioBase64,
        mimeType = "audio/webm",
        filename = "recording.webm",
        languageCode = "unknown",
        mode = "transcribe",
      } = req.body || {};

      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "audioBase64 is required.", requestId: req.requestId });
      }

      const result = await transcribeAudio({
        audioBase64,
        mimeType,
        filename,
        languageCode,
        mode,
        requestId: req.requestId,
      });
      res.json({ ...result, requestId: req.requestId });
    } catch (err) {
      handleSarvamError(req, res, err, "voice_stt", "Speech-to-text failed.");
    }
  });

  // 4. Text-to-Speech (bulbul:v4-flash / bulbul:v3)
  router.post("/voice/tts", voiceLimiter, async (req, res) => {
    try {
      const {
        text,
        languageCode = "en-IN",
        model = "bulbul:v4-flash",
        speaker = "",
      } = req.body || {};

      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required for TTS.", requestId: req.requestId });
      }

      const result = await synthesizeSpeech({
        text: text.trim(),
        languageCode,
        model,
        speaker,
        requestId: req.requestId,
      });
      res.json({ ...result, requestId: req.requestId });
    } catch (err) {
      handleSarvamError(req, res, err, "voice_tts", "Text-to-speech failed.");
    }
  });

  // 5. Text-to-Text Translation (sarvam-translate:v1 / mayura:v1)
  router.post("/voice/translate", voiceLimiter, async (req, res) => {
    try {
      const {
        text,
        sourceLanguage = "auto",
        targetLanguage = "hi-IN",
        mode = "formal",
        model = "",
      } = req.body || {};

      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required for translation.", requestId: req.requestId });
      }

      const result = await translateText({
        text: text.trim(),
        sourceLanguage,
        targetLanguage,
        mode,
        model,
        requestId: req.requestId,
      });
      res.json({ ...result, requestId: req.requestId });
    } catch (err) {
      handleSarvamError(req, res, err, "voice_translate", "Translation failed.");
    }
  });

  // 6. Text-to-Text AI Transform (sarvam-105b: polish, summarize, action_items, calm_rewrite, study_notes)
  router.post("/voice/transform", voiceLimiter, async (req, res) => {
    try {
      const { text, task = "polish", targetLanguage = "en-IN" } = req.body || {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required.", requestId: req.requestId });
      }

      const result = await transformTextWithLLM({
        text: text.trim(),
        task,
        targetLanguage,
        requestId: req.requestId,
      });
      res.json({ ...result, requestId: req.requestId });
    } catch (err) {
      handleSarvamError(req, res, err, "voice_transform", "Text transformation failed.");
    }
  });

  // 7. Full Speech-to-Speech Pipeline: Audio -> STT (saaras:v4) -> Translate/AI -> TTS (bulbul:v4-flash)
  router.post("/voice/speech-to-speech", voiceJson, voiceLimiter, async (req, res) => {
    try {
      const {
        audioBase64,
        mimeType = "audio/webm",
        filename = "recording.webm",
        sourceLanguage = "unknown",
        targetLanguage = "hi-IN",
        transformTask = "translate", // translate | polish | summarize | action_items | calm_rewrite
        ttsModel = "bulbul:v4-flash",
        speaker = "",
      } = req.body || {};

      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "audioBase64 is required.", requestId: req.requestId });
      }

      // Step 1: STT
      const stt = await transcribeAudio({
        audioBase64,
        mimeType,
        filename,
        languageCode: sourceLanguage,
        mode: "transcribe",
        requestId: req.requestId,
      });

      if (!stt.transcript.trim()) {
        return res.status(422).json({
          error: "No speech detected in the recording. Please try speaking closer to the mic.",
          requestId: req.requestId,
        });
      }

      // Step 2: Text-to-Text (translate OR AI transform)
      let outputText = stt.transcript;
      let textModel = "none";
      const normTarget = normalizeLangCode(targetLanguage, "hi-IN");

      if (transformTask === "translate") {
        const src =
          stt.languageCode && LANGUAGE_MAP.has(stt.languageCode)
            ? stt.languageCode
            : "auto";
        if (src !== normTarget) {
          const tr = await translateText({
            text: stt.transcript,
            sourceLanguage: src,
            targetLanguage: normTarget,
            requestId: req.requestId,
          });
          outputText = tr.translatedText;
          textModel = tr.model;
        }
      } else {
        const tx = await transformTextWithLLM({
          text: stt.transcript,
          task: transformTask,
          targetLanguage: normTarget,
          requestId: req.requestId,
        });
        outputText = tx.outputText;
        textModel = tx.model;
      }

      // Step 3: TTS (if target language is one of Bulbul's 11 core languages)
      let audioResult = null;
      let ttsWarning = null;
      const targetMeta = LANGUAGE_MAP.get(normTarget);
      if (targetMeta?.ttsCode) {
        audioResult = await synthesizeSpeech({
          text: outputText,
          languageCode: normTarget,
          model: ttsModel,
          speaker,
          requestId: req.requestId,
        });
      } else {
        ttsWarning = `Transcript & text completed in ${targetMeta?.name || normTarget}. Sarvam Bulbul TTS supports the 11 core languages for voice playback.`;
      }

      res.json({
        transcript: stt.transcript,
        detectedLanguage: stt.languageCode,
        outputText,
        targetLanguage: normTarget,
        audioBase64: audioResult?.audioBase64 || null,
        mimeType: audioResult?.mimeType || null,
        ttsWarning,
        models: {
          stt: stt.model,
          text: textModel,
          tts: audioResult?.model || null,
        },
        requestId: req.requestId,
      });
    } catch (err) {
      handleSarvamError(req, res, err, "voice_sts", "Speech-to-speech pipeline failed.");
    }
  });

  return router;
}
