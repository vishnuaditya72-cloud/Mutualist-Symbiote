import { useState, useRef, useEffect, useCallback } from "react";
import { apiFetch } from "../api.js";
import { logger } from "../logger.js";
import { useLocalStorage } from "./useLocalStorage.js";
import { LANGUAGE_MAP } from "../data/languages.js";
import { executeVoiceCommand } from "../utils/voiceCommands.js";

const SILENCE_RMS_THRESHOLD = 0.022;
const SPEECH_MIN_MS = 180;
const SILENCE_STOP_MS = 1800;
const NO_SPEECH_TIMEOUT_MS = 15000;
const MAX_TURN_DURATION_MS = 25000;
const AUTO_RESUME_DELAY_MS = 450;

function normalizeAudioMime(rawMime, fallback = "audio/webm") {
  const base = String(rawMime || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!base) return fallback;
  if (base === "audio/m4a" || base === "audio/mp4a-latm" || base === "video/mp4") return "audio/mp4";
  if (base === "audio/x-webm") return "audio/webm";
  if (base === "audio/x-ogg" || base === "video/ogg") return "audio/ogg";
  return base;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read voice recording."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Global Hands-Free & Push-to-Talk Voice Assistant Hook.
 *
 * Modes:
 * - "off": silent standard app
 * - "v2t": Voice -> Text (transcribes & runs real app/DB actions silently)
 * - "v2v": Voice -> Voice (transcribes, runs real app/DB actions, & speaks replies via Bulbul TTS)
 *
 * Optional Autonomous Mode:
 * - Uses Web Audio API RMS silence detection to auto-stop after speaking
 *   and smoothly resume listening once the response completes.
 * - Includes safety timeouts, error backoff (never infinite error-loops),
 *   and full cleanup on unmount or switching to "off".
 */
export function useVoiceAssistant({ speechPlayer, getCommandContext }) {
  const [mode, setMode] = useLocalStorage("ac_voice_mode_v1", "off"); // "off" | "v2t" | "v2v"
  const [autonomous, setAutonomous] = useLocalStorage("ac_voice_auto_v1", false);
  const [inputLang, setInputLang] = useLocalStorage("ac_voice_lang_v1", "unknown"); // "unknown" | BCP-47

  const [phase, setPhase] = useState("idle"); // "idle" | "listening" | "processing" | "speaking" | "paused"
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0); // 0..1 live mic energy bar
  const [history, setHistory] = useState([]); // last 6 turns { id, role, text, action? }

  const modeRef = useRef(mode);
  const autoRef = useRef(autonomous);
  const langRef = useRef(inputLang);
  const ctxGetterRef = useRef(getCommandContext);
  const speechPlayerRef = useRef(speechPlayer);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const chunksRef = useRef([]);
  const resumeTimerRef = useRef(null);
  const shouldProcessRef = useRef(true);
  const unmountedRef = useRef(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    autoRef.current = autonomous;
  }, [autonomous]);
  useEffect(() => {
    langRef.current = inputLang;
  }, [inputLang]);
  useEffect(() => {
    ctxGetterRef.current = getCommandContext;
  }, [getCommandContext]);
  useEffect(() => {
    speechPlayerRef.current = speechPlayer;
  }, [speechPlayer]);

  const appendTurn = useCallback((role, text, action = "") => {
    const clean = String(text || "").trim();
    if (!clean) return;
    setHistory((prev) => [
      ...prev.slice(-5),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role, text: clean, action },
    ]);
  }, []);

  const cleanupMedia = useCallback(() => {
    clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLevel(0);
  }, []);

  const stopAll = useCallback(
    (nextPhase = "idle") => {
      shouldProcessRef.current = false;
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop race
        }
      }
      recorderRef.current = null;
      cleanupMedia();
      speechPlayerRef.current?.stop?.();
      if (!unmountedRef.current) {
        setPhase(nextPhase);
      }
    },
    [cleanupMedia]
  );

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopAll("idle");
    };
  }, [stopAll]);

  const startListeningRef = useRef(null);

  const scheduleNextAutoTurn = useCallback(() => {
    clearTimeout(resumeTimerRef.current);
    if (unmountedRef.current) return;
    if (!autoRef.current || modeRef.current === "off") {
      setPhase("idle");
      return;
    }
    setPhase("idle");
    setStatusMessage("Ready — listening again shortly…");
    resumeTimerRef.current = setTimeout(() => {
      if (!unmountedRef.current && autoRef.current && modeRef.current !== "off") {
        startListeningRef.current?.();
      }
    }, AUTO_RESUME_DELAY_MS);
  }, []);

  const processCapturedAudio = useCallback(
    async (blob, cleanType) => {
      if (unmountedRef.current || modeRef.current === "off") return;
      setPhase("processing");
      setError("");
      setStatusMessage("Transcribing with saaras:v4…");

      try {
        const audioBase64 = await blobToBase64(blob);
        const ext = cleanType.includes("ogg")
          ? "ogg"
          : cleanType.includes("mp4")
            ? "m4a"
            : cleanType.includes("wav")
              ? "wav"
              : "webm";

        const stt = await apiFetch(
          "/voice/stt",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64,
              mimeType: cleanType,
              filename: `voice-cmd.${ext}`,
              languageCode: langRef.current || "unknown",
              mode: "transcribe",
            }),
          },
          "global_voice_stt"
        );

        const transcript = (stt.transcript || "").trim();
        const detectedLang =
          stt.languageCode && stt.languageCode !== "unknown" && stt.languageCode !== "auto"
            ? stt.languageCode
            : langRef.current !== "unknown"
              ? langRef.current
              : "en-IN";

        if (!transcript) {
          setStatusMessage("No clear speech detected.");
          if (autoRef.current && modeRef.current !== "off") {
            setPhase("paused");
          } else {
            setPhase("idle");
          }
          return;
        }

        appendTurn("user", transcript);
        setStatusMessage("Running your request…");

        const ctx = ctxGetterRef.current?.() || {};
        const result = await executeVoiceCommand({
          transcript,
          detectedLanguage: detectedLang,
          replyLanguage: langRef.current !== "unknown" ? langRef.current : "match",
          ctx,
        });

        appendTurn("assistant", result.reply, result.action);

        // Speak reply only in Voice -> Voice mode when target language supports Bulbul TTS
        if (modeRef.current === "v2v" && result.reply) {
          const langMeta = LANGUAGE_MAP.get(result.languageCode);
          const ttsLang = langMeta?.core11 ? result.languageCode : "en-IN";
          setPhase("speaking");
          setStatusMessage("Speaking response…");
          await speechPlayerRef.current.speak({
            id: "global-voice-reply",
            text: result.reply,
            languageCode: ttsLang,
            model: "bulbul:v4-flash",
            onError: (msg) => setError(msg),
            onEnded: () => {
              if (!unmountedRef.current) {
                setStatusMessage("");
                scheduleNextAutoTurn();
              }
            },
          });
        } else {
          setStatusMessage(result.reply);
          scheduleNextAutoTurn();
        }
      } catch (err) {
        logger.error("Global voice pipeline error", {
          step: "global_voice_error",
          error: err,
        });
        setError(err.message || "Voice request failed.");
        setStatusMessage("Paused — tap Speak to try again.");
        setPhase("paused");
      }
    },
    [appendTurn, scheduleNextAutoTurn]
  );

  const startListening = useCallback(async () => {
    setError("");
    if (modeRef.current === "off") return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone recording is not supported in this browser.");
      setPhase("paused");
      return;
    }

    // Stop any playing voice so the app never listens to itself
    speechPlayerRef.current?.stop?.();
    cleanupMedia();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (unmountedRef.current || modeRef.current === "off") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      shouldProcessRef.current = true;

      const preferredType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      // Track speech/silence state for autonomous VAD mode
      const startedAt = Date.now();
      let speechStartAt = 0;
      let lastSpeechAt = 0;
      let speechConfirmed = false;
      let timedOutNoSpeech = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const rawType = recorder.mimeType || "audio/webm";
        const cleanType = normalizeAudioMime(rawType, "audio/webm");
        const blob = new Blob(chunksRef.current, { type: cleanType });
        const canProcess = shouldProcessRef.current;
        recorderRef.current = null;
        cleanupMedia();

        if (!canProcess || unmountedRef.current || modeRef.current === "off") {
          return;
        }
        if (timedOutNoSpeech) {
          setStatusMessage("No speech heard — paused to save battery & API calls.");
          setPhase("paused");
          return;
        }
        if (blob.size < 400) {
          setStatusMessage("Recording was too short. Try again.");
          setPhase(autoRef.current ? "paused" : "idle");
          return;
        }
        processCapturedAudio(blob, cleanType);
      };

      // Setup live mic energy meter (+ autonomous silence detection)
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        audioCtx.resume?.().catch(() => {});
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);

        const tick = () => {
          if (!recorderRef.current || recorderRef.current.state !== "recording") return;
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (let i = 0; i < samples.length; i += 1) {
            const norm = (samples[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / samples.length);
          setLevel(Math.min(1, rms * 6.5));

          const now = Date.now();
          if (autoRef.current) {
            if (rms > SILENCE_RMS_THRESHOLD) {
              if (!speechStartAt) speechStartAt = now;
              lastSpeechAt = now;
              if (now - speechStartAt >= SPEECH_MIN_MS && !speechConfirmed) {
                speechConfirmed = true;
                setStatusMessage("Hearing you…");
              }
            } else {
              speechStartAt = 0;
              if (speechConfirmed && now - lastSpeechAt >= SILENCE_STOP_MS) {
                recorder.stop();
                return;
              }
            }

            if (!speechConfirmed && now - startedAt >= NO_SPEECH_TIMEOUT_MS) {
              timedOutNoSpeech = true;
              recorder.stop();
              return;
            }
          }

          if (now - startedAt >= MAX_TURN_DURATION_MS) {
            recorder.stop();
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      recorder.start();
      setPhase("listening");
      setStatusMessage(
        autoRef.current
          ? "Listening — speak naturally, I'll stop when you pause."
          : "Listening — tap Send when you're done speaking."
      );
    } catch (err) {
      cleanupMedia();
      const msg =
        err?.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser."
          : err?.message || "Could not access microphone.";
      setError(msg);
      setPhase("paused");
    }
  }, [cleanupMedia, processCapturedAudio]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const stopAndSend = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      shouldProcessRef.current = true;
      recorderRef.current.stop();
    }
  }, []);

  const selectMode = useCallback(
    (nextMode) => {
      stopAll("idle");
      setError("");
      setMode(nextMode);
      modeRef.current = nextMode;
      if (nextMode === "off") {
        setStatusMessage("");
        return;
      }
      setStatusMessage(
        nextMode === "v2v"
          ? "Voice → Voice ready."
          : "Voice → Text ready."
      );
      if (autoRef.current) {
        resumeTimerRef.current = setTimeout(() => {
          if (!unmountedRef.current && modeRef.current !== "off" && autoRef.current) {
            startListeningRef.current?.();
          }
        }, 180);
      }
    },
    [setMode, stopAll]
  );

  const toggleAutonomous = useCallback(
    (checked) => {
      const next = Boolean(checked);
      setAutonomous(next);
      autoRef.current = next;
      setError("");
      if (!next) {
        stopAll("idle");
        setStatusMessage(modeRef.current === "off" ? "" : "Manual push-to-talk mode.");
        return;
      }
      if (modeRef.current !== "off") {
        startListeningRef.current?.();
      } else {
        // Opting into autonomous mode with Voice off smoothly selects Voice -> Voice
        setMode("v2v");
        modeRef.current = "v2v";
        startListeningRef.current?.();
      }
    },
    [setAutonomous, setMode, stopAll]
  );

  return {
    mode,
    autonomous,
    inputLang,
    phase,
    statusMessage,
    error,
    level,
    history,
    isActive: mode !== "off",
    selectMode,
    toggleAutonomous,
    setInputLang,
    startListening,
    stopAndSend,
    stopAll: () => stopAll("idle"),
    clearHistory: () => setHistory([]),
  };
}
