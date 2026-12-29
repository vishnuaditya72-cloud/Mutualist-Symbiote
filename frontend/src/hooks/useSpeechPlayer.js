import { useState, useRef, useEffect, useCallback } from "react";
import { apiFetch } from "../api.js";
import { logger } from "../logger.js";
import { base64ToBlobUrl } from "../utils/audio.js";

const MAX_CACHE_ITEMS = 25;

/**
 * Reusable single-voice TTS player hook:
 * - Guarantees AT MOST ONE voice plays at any time across the app
 * - Cancels in-flight TTS requests if another Listen button is clicked
 * - Clicking the active item toggles Stop immediately (no duplicate API call)
 * - In-memory LRU audio cache avoids re-spending Sarvam TTS tokens on repeats
 */
export function useSpeechPlayer() {
  const [speakingId, setSpeakingId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [meta, setMeta] = useState("");

  const audioRef = useRef(null);
  const abortRef = useRef(null);
  const cacheRef = useRef(new Map());

  const stop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeakingId(null);
    setLoadingId(null);
  }, []);

  // Cleanup all cached object URLs and active playback on unmount
  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      stop();
      for (const entry of cache.values()) {
        URL.revokeObjectURL(entry.url);
      }
      cache.clear();
    };
  }, [stop]);

  const playUrl = useCallback(
    async (url, id, onEnded) => {
      // Always stop any previous audio instance before creating a new one
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }

      const audio = new Audio(url);
      audioRef.current = audio;
      setAudioUrl(url);
      setSpeakingId(id);

      audio.onended = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setSpeakingId(null);
          if (typeof onEnded === "function") onEnded();
        }
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
          setSpeakingId(null);
          if (typeof onEnded === "function") onEnded();
        }
      };

      try {
        await audio.play();
      } catch (err) {
        // Ignore AbortError caused by rapid Stop/Switch
        if (err?.name !== "AbortError") {
          logger.warn("Audio play blocked or failed", { step: "tts_play", error: err });
        }
        setSpeakingId(null);
        if (typeof onEnded === "function") onEnded();
      }
    },
    []
  );

  const speak = useCallback(
    async ({
      id = "default",
      text,
      languageCode = "en-IN",
      model = "bulbul:v4-flash",
      speaker = "",
      autoPlay = true,
      onError,
      onEnded,
    }) => {
      const cleanText = String(text || "").replace(/\s+/g, " ").trim().slice(0, 2500);
      if (!cleanText) return null;

      // Toggle behavior: clicking Listen again on the active voice stops it cleanly
      if (speakingId === id || loadingId === id) {
        stop();
        return { stopped: true };
      }

      // Immediately kill any previous voice or pending request
      stop();

      const cacheKey = `${model}|${languageCode}|${speaker}|${cleanText}`;
      const cache = cacheRef.current;
      if (cache.has(cacheKey)) {
        const hit = cache.get(cacheKey);
        // Refresh LRU order
        cache.delete(cacheKey);
        cache.set(cacheKey, hit);
        setMeta(`${hit.meta} • cached`);
        if (autoPlay) {
          await playUrl(hit.url, id, onEnded);
        } else {
          setAudioUrl(hit.url);
          if (typeof onEnded === "function") onEnded();
        }
        return { url: hit.url, cached: true };
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setLoadingId(id);

      try {
        const data = await apiFetch(
          "/voice/tts",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              text: cleanText,
              languageCode,
              model,
              speaker,
            }),
          },
          "voice_tts"
        );

        // Bail out if another request superseded this one while awaiting
        if (abortRef.current !== controller) return null;
        abortRef.current = null;

        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || "audio/wav");
        const nextMeta = `TTS • ${data.model} • speaker=${data.speaker} • ${data.languageCode}${
          data.cached ? " • server-cached" : ""
        }`;

        cache.set(cacheKey, { url, meta: nextMeta });
        if (cache.size > MAX_CACHE_ITEMS) {
          const oldestKey = cache.keys().next().value;
          const oldest = cache.get(oldestKey);
          if (oldest?.url) URL.revokeObjectURL(oldest.url);
          cache.delete(oldestKey);
        }

        setMeta(nextMeta);
        setLoadingId(null);

        if (autoPlay) {
          await playUrl(url, id, onEnded);
        } else {
          setAudioUrl(url);
          if (typeof onEnded === "function") onEnded();
        }
        return { url, cached: Boolean(data.cached) };
      } catch (err) {
        if (err?.name === "AbortError") return null;
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoadingId(null);
        }
        logger.error("TTS failed", { step: "voice_tts", error: err });
        if (onError) onError(err.message || "Could not play voice audio.");
        if (typeof onEnded === "function") onEnded();
        return null;
      }
    },
    [loadingId, playUrl, speakingId, stop]
  );

  const loadExternalAudio = useCallback(
    async (base64, mimeType = "audio/wav", id = "sts", autoPlay = true) => {
      stop();
      const url = base64ToBlobUrl(base64, mimeType);
      setAudioUrl(url);
      if (autoPlay) {
        await playUrl(url, id);
      }
      return url;
    },
    [playUrl, stop]
  );

  return {
    speakingId,
    loadingId,
    audioUrl,
    meta,
    speak,
    stop,
    loadExternalAudio,
  };
}
