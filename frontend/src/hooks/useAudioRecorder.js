import { useState, useRef, useEffect, useCallback } from "react";
import { logger } from "../logger.js";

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
    reader.onerror = () => reject(new Error("Could not read audio data."));
    reader.readAsDataURL(blob);
  });
}

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioBase64, setAudioBase64] = useState("");
  const [mimeType, setMimeType] = useState("audio/webm");
  const [filename, setFilename] = useState("recording.webm");
  const [recordError, setRecordError] = useState("");

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const prevUrlRef = useRef("");

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    return () => {
      stopTracks();
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, [stopTracks]);

  const setNewAudio = useCallback(async (blob, nextName = "recording.webm") => {
    if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    const url = URL.createObjectURL(blob);
    prevUrlRef.current = url;
    const base64 = await blobToBase64(blob);
    setAudioUrl(url);
    setAudioBase64(base64);
    setMimeType(normalizeAudioMime(blob.type, "audio/webm"));
    setFilename(nextName);
  }, []);

  const startRecording = useCallback(async () => {
    setRecordError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const rawType = recorder.mimeType || "audio/webm";
        const cleanType = normalizeAudioMime(rawType, "audio/webm");
        const blob = new Blob(chunksRef.current, { type: cleanType });
        stopTracks();
        setIsRecording(false);
        if (blob.size > 0) {
          const ext = cleanType.includes("ogg")
            ? "ogg"
            : cleanType.includes("mp4")
              ? "m4a"
              : cleanType.includes("wav")
                ? "wav"
                : "webm";
          await setNewAudio(blob, `recording.${ext}`);
          logger.info("Audio recording captured", {
            step: "audio_record_stop",
            sizeBytes: blob.size,
            mimeType: cleanType,
            rawMimeType: rawType,
          });
        }
      };

      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
      logger.info("Audio recording started", { step: "audio_record_start" });
    } catch (err) {
      stopTracks();
      const msg =
        err?.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access and try again."
          : err?.message || "Could not start microphone recording.";
      setRecordError(msg);
      logger.warn("Audio recording failed", { step: "audio_record_error", error: err });
    }
  }, [setNewAudio, stopTracks]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      stopTracks();
      setIsRecording(false);
    }
  }, [stopTracks]);

  const loadAudioFile = useCallback(
    async (file) => {
      if (!file) return;
      setRecordError("");
      try {
        await setNewAudio(file, file.name || "upload.wav");
        logger.info("Audio file loaded", {
          step: "audio_file_load",
          filename: file.name,
          sizeBytes: file.size,
        });
      } catch (err) {
        setRecordError(err.message || "Could not read selected audio file.");
      }
    },
    [setNewAudio]
  );

  const clearAudio = useCallback(() => {
    if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    prevUrlRef.current = "";
    setAudioUrl("");
    setAudioBase64("");
    setElapsedSec(0);
    setRecordError("");
  }, []);

  return {
    isRecording,
    elapsedSec,
    audioUrl,
    audioBase64,
    mimeType,
    filename,
    recordError,
    startRecording,
    stopRecording,
    loadAudioFile,
    clearAudio,
  };
}
