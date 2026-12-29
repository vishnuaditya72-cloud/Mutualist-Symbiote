import { useState, useRef, useEffect, useCallback } from "react";
import { AGE_PROFILES, PACE_OPTIONS, CALM_STYLES, getAgeProfile } from "../data/personalization.js";
import { SARVAM_LANGUAGES, LANGUAGE_MAP } from "../data/languages.js";
import { useAudioRecorder } from "../hooks/useAudioRecorder.js";
import { apiFetch } from "../api.js";
import { logger } from "../logger.js";
import { CalmBreathWidget } from "./CalmBreathWidget.jsx";

const QUICK_PROMPTS = [
  "I feel overwhelmed and can't pick what to start",
  "मुझे काम शुरू करने में डर लग रहा है",
  "I keep checking my phone instead of working",
  "I'm tired — give me a peaceful 5-minute plan",
];

export function PeaceCoachChat({
  profile,
  onUpdateProfile,
  messages,
  loading,
  peaceScore,
  peaceLabel,
  speakingId,
  loadingSpeechId,
  onSendMessage,
  onClearChat,
  onQuickAction,
  onSpeakText,
  onBreathRound,
}) {
  const [input, setInput] = useState("");
  const [showCustomize, setShowCustomize] = useState(false);

  // Conversation input mode & chat-scoped language controls (independent of global app language)
  const [inputMode, setInputMode] = useState("text"); // text | voice
  const [chatReplyLang, setChatReplyLang] = useState("match"); // match | any of 23 BCP-47 codes
  const [voiceInputLang, setVoiceInputLang] = useState("unknown"); // unknown (auto-detect) | code
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [voiceError, setVoiceError] = useState("");

  // Present-chat translator state (independent of other app chats/views)
  // Stores converted text & language per message so every bubble updates IN PLACE
  const [translateTarget, setTranslateTarget] = useState("hi-IN");
  const [translations, setTranslations] = useState({}); // { [msgIndex]: { text, lang, model, unchanged? } }
  const [translatingKey, setTranslatingKey] = useState(null); // "all" | msgIndex | null

  const endRef = useRef(null);
  const lastHandledAudioRef = useRef("");
  const recorder = useAudioRecorder();
  const ageProfile = getAgeProfile(profile.ageGroup);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Clear local translations when chat is cleared
  useEffect(() => {
    if (messages.length === 0) setTranslations({});
  }, [messages.length]);

  const submitText = useCallback(
    (text, detectedLang = "auto") => {
      const clean = String(text || "").trim();
      if (!clean || loading) return;
      onSendMessage(clean, {
        inputLanguage: detectedLang,
        replyLanguage: chatReplyLang,
      });
    },
    [chatReplyLang, loading, onSendMessage]
  );

  const submit = useCallback(
    (e) => {
      e.preventDefault();
      if (!input.trim() || loading) return;
      const text = input.trim();
      setInput("");
      submitText(text, "auto");
    },
    [input, loading, submitText]
  );

  const runVoiceToText = useCallback(
    async (b64, mime, fname) => {
      if (!b64) return;
      setVoiceError("");
      setVoiceNotice("");
      setTranscribing(true);
      try {
        const data = await apiFetch(
          "/voice/stt",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: b64,
              mimeType: mime,
              filename: fname,
              languageCode: voiceInputLang,
              mode: "transcribe",
            }),
          },
          "chat_voice_stt"
        );
        const transcript = (data.transcript || "").trim();
        const detected = data.languageCode || "auto";
        if (!transcript) {
          setVoiceError("No speech detected — please try speaking a little closer to your mic.");
          return;
        }
        const langName = LANGUAGE_MAP.get(detected)?.name || detected;
        setVoiceNotice(`Heard (${langName}): "${transcript}"`);
        recorder.clearAudio();
        if (autoSendVoice) {
          submitText(transcript, detected);
        } else {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setInputMode("text");
        }
      } catch (err) {
        logger.error("Chat voice STT failed", { step: "chat_voice_stt", error: err });
        setVoiceError(err.message || "Could not transcribe voice recording.");
      } finally {
        setTranscribing(false);
      }
    },
    [autoSendVoice, recorder, submitText, voiceInputLang]
  );

  // Automatically transcribe newly recorded audio once when recording stops
  useEffect(() => {
    if (
      inputMode === "voice" &&
      !recorder.isRecording &&
      recorder.audioBase64 &&
      recorder.audioBase64 !== lastHandledAudioRef.current
    ) {
      lastHandledAudioRef.current = recorder.audioBase64;
      runVoiceToText(recorder.audioBase64, recorder.mimeType, recorder.filename);
    }
  }, [
    inputMode,
    recorder.isRecording,
    recorder.audioBase64,
    recorder.mimeType,
    recorder.filename,
    runVoiceToText,
  ]);

  const translateSingle = useCallback(
    async (idx, msg, targetLangOverride) => {
      const targetLang = targetLangOverride || translateTarget;
      const originalLang =
        msg.languageCode && msg.languageCode !== "auto" && msg.languageCode !== "unknown"
          ? msg.languageCode
          : "auto";

      // If user switches back to the message's original language, restore in place (0 API calls)
      if (originalLang !== "auto" && targetLang === originalLang) {
        setTranslations((prev) => {
          if (!(idx in prev)) return prev;
          const next = { ...prev };
          delete next[idx];
          return next;
        });
        return;
      }

      setVoiceError("");
      setTranslatingKey(idx);
      try {
        const data = await apiFetch(
          "/voice/translate",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: msg.content,
              sourceLanguage: originalLang,
              targetLanguage: targetLang,
              mode: "formal",
            }),
          },
          "chat_translate_one"
        );
        if (data.unchanged) {
          setTranslations((prev) => {
            const next = { ...prev };
            delete next[idx];
            return next;
          });
          setVoiceNotice(
            `This message is already in ${LANGUAGE_MAP.get(targetLang)?.name || targetLang}.`
          );
        } else {
          setTranslations((prev) => ({
            ...prev,
            [idx]: {
              text: data.translatedText,
              lang: targetLang,
              sourceLang: data.sourceLanguageCode || originalLang,
              model: data.model,
            },
          }));
        }
      } catch (err) {
        logger.error("Chat translation failed", { step: "chat_translate_one", error: err });
        setVoiceError(err.message || "Could not translate this message.");
      } finally {
        setTranslatingKey(null);
      }
    },
    [translateTarget]
  );

  const restoreOriginalMessage = useCallback((idx) => {
    setTranslations((prev) => {
      if (!(idx in prev)) return prev;
      const next = { ...prev };
      delete next[idx];
      return next;
    });
  }, []);

  const translateEntireChat = useCallback(async () => {
    if (!messages.length) return;
    setVoiceError("");
    setTranslatingKey("all");
    try {
      const nextMap = { ...translations };
      for (let i = 0; i < messages.length; i += 1) {
        const msg = messages[i];
        const originalLang =
          msg.languageCode && msg.languageCode !== "auto" && msg.languageCode !== "unknown"
            ? msg.languageCode
            : "auto";
        if (originalLang !== "auto" && originalLang === translateTarget) {
          delete nextMap[i];
          continue;
        }
        if (nextMap[i]?.lang === translateTarget) continue;
        const data = await apiFetch(
          "/voice/translate",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: msg.content,
              sourceLanguage: originalLang,
              targetLanguage: translateTarget,
              mode: "formal",
            }),
          },
          "chat_translate_all"
        );
        if (data.unchanged) {
          delete nextMap[i];
        } else {
          nextMap[i] = {
            text: data.translatedText,
            lang: translateTarget,
            sourceLang: data.sourceLanguageCode || originalLang,
            model: data.model,
          };
        }
      }
      setTranslations(nextMap);
      setVoiceNotice(
        `Converted present chat into ${LANGUAGE_MAP.get(translateTarget)?.name || translateTarget}.`
      );
    } catch (err) {
      logger.error("Full chat translation failed", { step: "chat_translate_all", error: err });
      setVoiceError(err.message || "Could not translate the chat.");
    } finally {
      setTranslatingKey(null);
    }
  }, [messages, translateTarget, translations]);

  const hasTranslations = Object.keys(translations).length > 0;

  return (
    <div className="stack">
      {/* Compact Header & Optional Personalization Disclosure */}
      <div className="card subtle-card">
        <div className="row-between wrap">
          <div>
            <div className="step-eyebrow eyebrow-with-icon">
              <img src="/gifs/strategies/self_compassion.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
              <span>Multilingual Peace & Action Coach</span>
            </div>
            <h2 style={{ margin: "0.15rem 0 0" }}>
              Peace & Action Coach Chat
            </h2>
          </div>
          <div className="action-row wrap">
            <span className="badge subtle" title="Every message is handled independently with no prior user memory">
              Fresh user each message
            </span>
            <span className="badge rec-badge badge-with-icon">
              <img src="/gifs/strategies/grounding_54321.gif" alt="" aria-hidden="true" className="inline-gif-icon xs" />
              <span>{peaceScore}/100 · {peaceLabel}</span>
            </span>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowCustomize((s) => !s)}
            >
              {showCustomize ? "Hide Settings ▲" : "Customize & Breath ▼"}
            </button>
          </div>
        </div>

        {showCustomize && (
          <div className="divider-pad page-enter">
            <div className="profile-grid">
              <label className="planner-field">
                <span>Your Name</span>
                <input
                  type="text"
                  placeholder="Optional"
                  value={profile.name}
                  onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                />
              </label>
              <label className="planner-field">
                <span>Life Stage</span>
                <select
                  value={profile.ageGroup}
                  onChange={(e) => onUpdateProfile({ ...profile, ageGroup: e.target.value })}
                >
                  {AGE_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="planner-field">
                <span>Preferred Pace</span>
                <select
                  value={profile.pace}
                  onChange={(e) => onUpdateProfile({ ...profile, pace: e.target.value })}
                >
                  {PACE_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="planner-field">
                <span>Calm Reset Style</span>
                <select
                  value={profile.calmStyle}
                  onChange={(e) => onUpdateProfile({ ...profile, calmStyle: e.target.value })}
                >
                  {CALM_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div style={{ marginTop: "0.9rem" }}>
              <CalmBreathWidget compact onCompleteRound={onBreathRound} />
            </div>
          </div>
        )}
      </div>

      {/* Main Chat Card */}
      <div className="card chat-card">
        {/* Present-Chat Language Translator Bar (isolated from global app language) */}
        <div className="chat-translate-bar">
          <div className="action-row wrap">
            <label className="inline-select">
              <span className="muted small">Reply in:</span>
              <select
                value={chatReplyLang}
                onChange={(e) => setChatReplyLang(e.target.value)}
                aria-label="Reply language for this chat"
              >
                <option value="match">Auto-match my language</option>
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name})
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-select">
              <span className="muted small">Translate chat:</span>
              <select
                value={translateTarget}
                onChange={(e) => setTranslateTarget(e.target.value)}
                aria-label="Translate present chat to language"
              >
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="secondary-btn"
              disabled={!messages.length || translatingKey === "all"}
              onClick={translateEntireChat}
            >
              {translatingKey === "all" ? "Translating..." : "🌐 Translate Chat"}
            </button>

            {hasTranslations && (
              <button
                type="button"
                className="resolve-btn"
                onClick={() => setTranslations({})}
              >
                Restore Originals
              </button>
            )}
          </div>

          {messages.length > 0 && (
            <button type="button" className="resolve-btn" onClick={onClearChat}>
              Clear Chat
            </button>
          )}
        </div>

        {(voiceError || recorder.recordError) && (
          <div className="error-banner" style={{ marginBottom: 0 }}>
            <span>{voiceError || recorder.recordError}</span>
            <button type="button" className="dismiss-btn" onClick={() => setVoiceError("")}>
              ×
            </button>
          </div>
        )}
        {voiceNotice && <div className="info-banner">{voiceNotice}</div>}

        {/* Chat Messages Thread */}
        <div className="chat-thread" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <p>
                <strong>
                  {profile.name ? `Hi ${profile.name} — ` : "Welcome — "}
                  {ageProfile.greeting}
                </strong>
              </p>
              <p className="muted small">
                Speak or type in any Indian language or English — Sarvam understands your language dynamically and answers right back.
              </p>
              <div className="chip-row center" style={{ marginTop: "0.75rem" }}>
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="chip"
                    onClick={() => submitText(q, "auto")}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const tr = translations[idx];
              const msgId = `chat-${idx}`;
              const isPlaying = speakingId === msgId;
              const isLoadingVoice = loadingSpeechId === msgId;
              const originalLang =
                msg.languageCode && msg.languageCode !== "auto" && msg.languageCode !== "unknown"
                  ? msg.languageCode
                  : "";
              const activeLang =
                tr?.lang || originalLang || (chatReplyLang !== "match" ? chatReplyLang : "en-IN");
              const activeLangMeta = LANGUAGE_MAP.get(activeLang);
              const displayContent = tr?.text || msg.content;
              const isTranslatingThis = translatingKey === idx || translatingKey === "all";
              const canSpeak = Boolean(onSpeakText && activeLangMeta?.ttsCode);

              return (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`chat-bubble ${msg.role === "user" ? "user" : "assistant"}`}
                >
                  <div className="chat-role">
                    {msg.role === "user" ? profile.name || "You" : "Peace Coach"}
                    <span className="badge subtle" style={{ marginLeft: "0.4rem" }}>
                      {activeLangMeta ? `${activeLangMeta.native} · ${activeLang}` : activeLang}
                    </span>
                    {tr && originalLang && originalLang !== tr.lang && (
                      <span className="chat-orig-hint">
                        (converted from {LANGUAGE_MAP.get(originalLang)?.name || originalLang})
                      </span>
                    )}
                    {msg.adaptiveFallback && (
                      <span className="badge subtle" style={{ marginLeft: "0.4rem" }}>
                        Built-in Guide
                      </span>
                    )}
                  </div>

                  {/* In-place message text: shows translated text directly in place of original */}
                  <p className="chat-text">
                    {isTranslatingThis ? "Converting language..." : displayContent}
                  </p>

                  {/* Per-message inline language converter (all 23 Sarvam languages) + Listen */}
                  <div className="chat-actions msg-inline-controls">
                    <select
                      className="msg-lang-select"
                      value={activeLang}
                      disabled={isTranslatingThis}
                      aria-label={`Convert message ${idx + 1} language`}
                      onChange={(e) => translateSingle(idx, msg, e.target.value)}
                    >
                      {SARVAM_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          🌐 {l.native} ({l.name})
                        </option>
                      ))}
                    </select>

                    {tr && (
                      <button
                        type="button"
                        className="chip"
                        onClick={() => restoreOriginalMessage(idx)}
                        title="Restore original message text"
                      >
                        ↩ Original
                      </button>
                    )}

                    {onSpeakText && (
                      <button
                        type="button"
                        className={`chip ${isPlaying ? "active" : ""}`}
                        disabled={!canSpeak || isTranslatingThis}
                        onClick={() => onSpeakText(displayContent, msgId, activeLang)}
                        title={
                          canSpeak
                            ? `Listen in ${activeLangMeta?.name || activeLang} (Sarvam Bulbul TTS, cached)`
                            : `Voice playback (Bulbul TTS) supports the 11 core languages; ${activeLangMeta?.name || activeLang} is text-only.`
                        }
                      >
                        {isLoadingVoice
                          ? "⏳ Loading..."
                          : isPlaying
                            ? "⏹ Stop"
                            : canSpeak
                              ? "🔊 Listen"
                              : "🔇 Text only"}
                      </button>
                    )}
                  </div>

                  {Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0 && (
                    <div className="chat-actions">
                      {msg.suggestedActions.map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          className="chip active"
                          onClick={() => onQuickAction(act)}
                        >
                          {act.label} →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {loading && (
            <div className="chat-bubble assistant">
              <div className="chat-role">Peace Coach</div>
              <p className="muted small" style={{ margin: 0 }}>
                Listening and shaping a calm reply in your language...
              </p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Mode Switcher: Text -> Text OR Voice -> Text */}
        <div className="mode-switcher-row">
          <div className="mode-tabs" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              className={inputMode === "text" ? "active" : ""}
              onClick={() => setInputMode("text")}
            >
              💬 Text → Text
            </button>
            <button
              type="button"
              className={inputMode === "voice" ? "active" : ""}
              onClick={() => setInputMode("voice")}
            >
              🎤 Voice → Text (saaras:v4)
            </button>
          </div>
          {inputMode === "voice" && (
            <label className="pin-toggle small">
              <input
                type="checkbox"
                checked={autoSendVoice}
                onChange={(e) => setAutoSendVoice(e.target.checked)}
              />
              Auto-send after speaking
            </label>
          )}
        </div>

        {inputMode === "text" ? (
          <form className="chat-input-row" onSubmit={submit}>
            <input
              type="text"
              placeholder={
                chatReplyLang === "match"
                  ? "Type in English, Hindi, Telugu, Tamil, Bengali, or any supported language..."
                  : `Type your message (coach replies in ${LANGUAGE_MAP.get(chatReplyLang)?.name || chatReplyLang})...`
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="primary-btn" disabled={loading || !input.trim()}>
              Send
            </button>
          </form>
        ) : (
          <div className="voice-composer">
            <select
              value={voiceInputLang}
              onChange={(e) => setVoiceInputLang(e.target.value)}
              aria-label="Spoken input language"
              style={{ width: "auto" }}
            >
              <option value="unknown">Auto-Detect Spoken Language</option>
              {SARVAM_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.name})
                </option>
              ))}
            </select>

            <button
              type="button"
              className={recorder.isRecording ? "danger-btn" : "primary-btn"}
              disabled={transcribing || loading}
              onClick={recorder.isRecording ? recorder.stopRecording : recorder.startRecording}
            >
              {transcribing
                ? "Transcribing with saaras:v4..."
                : recorder.isRecording
                  ? `⏹ Stop & Send (${recorder.elapsedSec}s)`
                  : "🎤 Speak Now"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
