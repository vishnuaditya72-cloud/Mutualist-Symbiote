import { useState, useRef, useEffect, useCallback } from "react";
import { BLOCKERS, ENERGY_OPTIONS, TIME_OPTIONS } from "../data/frameworks.js";
import { AGE_PROFILES, PACE_OPTIONS } from "../data/personalization.js";
import { SARVAM_LANGUAGES, LANGUAGE_MAP } from "../data/languages.js";
import { useAudioRecorder } from "../hooks/useAudioRecorder.js";
import { apiFetch } from "../api.js";
import { logger } from "../logger.js";

const BLOCKER_GIFS = {
  "I can't start": "/gifs/strategies/two_minute_rule.gif",
  "I am overthinking": "/gifs/strategies/cognitive_defusion.gif",
  "I feel overwhelmed": "/gifs/strategies/mind_sweep.gif",
  "I am afraid of failing": "/gifs/strategies/fear_setting.gif",
  "I don't feel confident": "/gifs/strategies/self_compassion.gif",
  "I am exhausted": "/gifs/strategies/energy_batching.gif",
  "I keep getting distracted": "/gifs/strategies/pomodoro.gif",
  "I am stuck perfecting": "/gifs/strategies/ugly_first_draft.gif",
};

const ENERGY_GIFS = {
  low: "/gifs/strategies/non_zero_day.gif",
  medium: "/gifs/strategies/energy_batching.gif",
  high: "/gifs/strategies/five_second_launch.gif",
};

/**
 * Calm, minimalist Step 1 Check-In:
 * One quiet focal point — type OR speak what's stopping you (saaras:v4 STT),
 * optionally convert your text in place across all 23 Sarvam languages + Listen (Bulbul TTS),
 * and continue in the language you choose.
 */
export function CheckInPage({
  greeting,
  promptHint,
  stats = {},
  statsLoading = false,
  onSelectStat,
  profile,
  onUpdateProfile,
  selectedBlocker,
  onSelectBlocker,
  brainDump,
  onBrainDumpChange,
  energyLevel,
  onEnergyChange,
  availableMinutes,
  onMinutesChange,
  loading,
  scopeHint = null,
  onClearScopeHint,
  onSubmit,
  onSpeakText,
  speakingId = null,
  loadingSpeechId = null,
  onBrowsePaths,
  onOpenChat,
  onOpenNudges,
}) {
  const [showOptions, setShowOptions] = useState(false);

  // Input mode & language controls (scoped to Quiet Check-In)
  const [inputMode, setInputMode] = useState("text"); // "text" | "voice"
  const [voiceInputLang, setVoiceInputLang] = useState("unknown"); // "unknown" (auto) | BCP-47
  const [replyLanguage, setReplyLanguage] = useState("match"); // "match" | BCP-47
  const [autoContinueVoice, setAutoContinueVoice] = useState(false);
  const [activeLang, setActiveLang] = useState("en-IN");
  const [originalSnapshot, setOriginalSnapshot] = useState(null); // { text, lang } | null
  const [transcribing, setTranscribing] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [voiceError, setVoiceError] = useState("");

  const lastHandledAudioRef = useRef("");
  const recorder = useAudioRecorder();

  const wins = stats.totalWins ?? 0;
  const journeys = stats.completedJourneys ?? 0;
  const streak = stats.streakDays ?? 0;
  const minutes = stats.totalFocusMinutes ?? 0;

  const activeLangMeta = LANGUAGE_MAP.get(activeLang);
  const canSpeak = Boolean(onSpeakText && activeLangMeta?.ttsCode && brainDump.trim());
  const isPlaying = speakingId === "checkin-draft";
  const isLoadingVoice = loadingSpeechId === "checkin-draft";

  const handleFormSubmit = useCallback(
    (e) => {
      e.preventDefault();
      onSubmit(e, {
        inputLanguage: activeLang || "auto",
        replyLanguage,
      });
    },
    [activeLang, onSubmit, replyLanguage]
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
          "checkin_voice_stt"
        );
        const transcript = (data.transcript || "").trim();
        const detected =
          data.languageCode && data.languageCode !== "unknown" && data.languageCode !== "auto"
            ? data.languageCode
            : voiceInputLang !== "unknown"
              ? voiceInputLang
              : "en-IN";

        if (!transcript) {
          setVoiceError("No speech detected — please try speaking a little closer to your mic.");
          return;
        }

        const langName = LANGUAGE_MAP.get(detected)?.name || detected;
        const nextText = brainDump.trim() ? `${brainDump.trim()} ${transcript}` : transcript;
        onBrainDumpChange(nextText);
        setActiveLang(detected);
        setOriginalSnapshot(null);
        setVoiceNotice(`Heard (${langName}): "${transcript}"`);
        recorder.clearAudio();
        if (scopeHint && onClearScopeHint) onClearScopeHint();

        if (autoContinueVoice) {
          onSubmit(null, {
            textOverride: nextText,
            inputLanguage: detected,
            replyLanguage,
          });
        } else {
          setInputMode("text");
        }
      } catch (err) {
        logger.error("Check-in voice STT failed", { step: "checkin_voice_stt", error: err });
        setVoiceError(err.message || "Could not transcribe voice recording.");
      } finally {
        setTranscribing(false);
      }
    },
    [
      autoContinueVoice,
      brainDump,
      onBrainDumpChange,
      onClearScopeHint,
      onSubmit,
      recorder,
      replyLanguage,
      scopeHint,
      voiceInputLang,
    ]
  );

  // Automatically transcribe newly recorded audio once recording stops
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

  const handleConvertLanguage = useCallback(
    async (targetLang) => {
      const clean = brainDump.trim();
      if (!clean) {
        setActiveLang(targetLang);
        return;
      }

      // Restore original text in 0 API calls if user switches back
      if (originalSnapshot && targetLang === originalSnapshot.lang) {
        onBrainDumpChange(originalSnapshot.text);
        setActiveLang(originalSnapshot.lang);
        setOriginalSnapshot(null);
        setVoiceNotice("");
        return;
      }

      if (targetLang === activeLang) return;

      setVoiceError("");
      setVoiceNotice("");
      setTranslating(true);
      try {
        const data = await apiFetch(
          "/voice/translate",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: originalSnapshot ? originalSnapshot.text : clean,
              sourceLanguage: originalSnapshot ? originalSnapshot.lang : "auto",
              targetLanguage: targetLang,
              mode: "formal",
            }),
          },
          "checkin_translate"
        );

        if (data.unchanged) {
          setActiveLang(targetLang);
          setVoiceNotice(
            `Your text is already in ${LANGUAGE_MAP.get(targetLang)?.name || targetLang}.`
          );
          return;
        }

        if (!originalSnapshot) {
          const detectedSrc =
            data.sourceLanguageCode && data.sourceLanguageCode !== "auto"
              ? data.sourceLanguageCode
              : activeLang;
          setOriginalSnapshot({ text: clean, lang: detectedSrc });
        }
        onBrainDumpChange(data.translatedText);
        setActiveLang(targetLang);
        setVoiceNotice(
          `Converted to ${LANGUAGE_MAP.get(targetLang)?.name || targetLang}.`
        );
      } catch (err) {
        logger.error("Check-in translation failed", { step: "checkin_translate", error: err });
        setVoiceError(err.message || "Could not convert text language.");
      } finally {
        setTranslating(false);
      }
    },
    [activeLang, brainDump, onBrainDumpChange, originalSnapshot]
  );

  const handleRestoreOriginal = useCallback(() => {
    if (!originalSnapshot) return;
    onBrainDumpChange(originalSnapshot.text);
    setActiveLang(originalSnapshot.lang);
    setOriginalSnapshot(null);
    setVoiceNotice("");
  }, [onBrainDumpChange, originalSnapshot]);

  return (
    <div className="serene-shell">
      <form className="card serene-card checkin-serene" onSubmit={handleFormSubmit}>
        <div className="step-eyebrow eyebrow-with-icon">
          <img
            src="/gifs/strategies/grounding_54321.gif"
            alt=""
            aria-hidden="true"
            className="inline-gif-icon sm"
          />
          <span>Step 1 • Quiet Check-In</span>
        </div>
        <h2 className="serene-heading">{greeting || "What is stopping you right now?"}</h2>
        <p className="muted serene-sub">
          Type or speak in any Indian language or English—no need to organize it. We'll pause for clarity, then pick one gentle step.
        </p>

        {/* Quiet Input Mode Switcher: Text -> Text OR Voice -> Text */}
        <div className="checkin-mode-row">
          <div className="mode-tabs" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              className={`tab-with-gif ${inputMode === "text" ? "active" : ""}`}
              onClick={() => setInputMode("text")}
            >
              <img
                src="/gifs/strategies/ugly_first_draft.gif"
                alt=""
                aria-hidden="true"
                className="inline-gif-icon xs"
              />
              <span>Text → Text</span>
            </button>
            <button
              type="button"
              className={`tab-with-gif ${inputMode === "voice" ? "active" : ""}`}
              onClick={() => setInputMode("voice")}
            >
              <img
                src="/gifs/strategies/flowtime.gif"
                alt=""
                aria-hidden="true"
                className="inline-gif-icon xs"
              />
              <span>Voice → Text</span>
            </button>
          </div>
          {inputMode === "voice" && (
            <label className="pin-toggle small">
              <input
                type="checkbox"
                checked={autoContinueVoice}
                onChange={(e) => setAutoContinueVoice(e.target.checked)}
              />
              Auto-continue after speaking
            </label>
          )}
        </div>

        {(voiceError || recorder.recordError) && (
          <div className="error-banner" style={{ marginBottom: "0.75rem" }}>
            <span>{voiceError || recorder.recordError}</span>
            <button
              type="button"
              className="dismiss-btn"
              onClick={() => setVoiceError("")}
              aria-label="Dismiss voice error"
            >
              ×
            </button>
          </div>
        )}
        {voiceNotice && (
          <div className="info-banner" style={{ marginBottom: "0.75rem" }}>
            {voiceNotice}
          </div>
        )}

        {scopeHint && (
          <div className="info-banner" role="status" style={{ marginBottom: "0.85rem" }}>
            <div className="row-between">
              <strong>Let's stay focused on breaking procrastination</strong>
              {onClearScopeHint && (
                <button
                  type="button"
                  className="dismiss-btn"
                  style={{ color: "#7a5214" }}
                  onClick={onClearScopeHint}
                  aria-label="Dismiss hint"
                >
                  ×
                </button>
              )}
            </div>
            <p style={{ margin: "0.35rem 0 0.5rem" }}>{scopeHint.message}</p>
            {scopeHint.examples?.length > 0 && (
              <div className="chip-row">
                {scopeHint.examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className="chip"
                    onClick={() => {
                      onBrainDumpChange(ex);
                      setOriginalSnapshot(null);
                      setActiveLang("en-IN");
                      if (onClearScopeHint) onClearScopeHint();
                    }}
                  >
                    "{ex}"
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {inputMode === "voice" ? (
          <div className="voice-composer checkin-voice-box">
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
                  ? `⏹ Stop (${recorder.elapsedSec}s)`
                  : "🎤 Speak Now"}
            </button>
          </div>
        ) : (
          <textarea
            rows={5}
            className="serene-textarea"
            disabled={translating}
            placeholder={
              promptHint ||
              "What task are you putting off, and what's making it feel hard to begin?"
            }
            value={translating ? "Converting language..." : brainDump}
            onChange={(e) => {
              if (scopeHint && onClearScopeHint) onClearScopeHint();
              setOriginalSnapshot(null);
              onBrainDumpChange(e.target.value);
            }}
          />
        )}

        {/* Compact inline language converter (all 23 Sarvam languages) + Listen */}
        {brainDump.trim().length > 0 && (
          <div className="checkin-inline-tools">
            <select
              className="msg-lang-select"
              value={activeLang}
              disabled={translating || transcribing}
              aria-label="Convert check-in text language"
              onChange={(e) => handleConvertLanguage(e.target.value)}
            >
              {SARVAM_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  🌐 {l.native} ({l.name})
                </option>
              ))}
            </select>

            {originalSnapshot && (
              <button
                type="button"
                className="chip"
                onClick={handleRestoreOriginal}
                title="Restore your original wording"
              >
                ↩ Original ({LANGUAGE_MAP.get(originalSnapshot.lang)?.name || originalSnapshot.lang})
              </button>
            )}

            {onSpeakText && (
              <button
                type="button"
                className={`chip ${isPlaying ? "active" : ""}`}
                disabled={!canSpeak || translating}
                onClick={() => onSpeakText(brainDump, "checkin-draft", activeLang)}
                title={
                  canSpeak
                    ? `Listen in ${activeLangMeta?.name || activeLang} (Sarvam Bulbul TTS, cached)`
                    : `Voice playback supports the 11 core languages; ${activeLangMeta?.name || activeLang} is text-only.`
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
        )}

        {/* Subtle Disclosure for Optional Personalization */}
        <button
          type="button"
          className="disclosure-toggle"
          aria-expanded={showOptions}
          onClick={() => setShowOptions((o) => !o)}
        >
          <span>
            {showOptions ? "▾" : "▸"} Customize for me{" "}
            <span className="muted">
              ({selectedBlocker} • {energyLevel} energy • {availableMinutes}m
              {replyLanguage !== "match"
                ? ` • Reply: ${LANGUAGE_MAP.get(replyLanguage)?.name || replyLanguage}`
                : ""}
              )
            </span>
          </span>
        </button>

        {showOptions && (
          <div className="options-drawer page-enter">
            <div>
              <h3>What feels closest?</h3>
              <div className="pill-grid">
                {BLOCKERS.map((b) => (
                  <button
                    type="button"
                    key={b}
                    className={`pill pill-with-gif ${selectedBlocker === b ? "active" : ""}`}
                    onClick={() => onSelectBlocker(b)}
                  >
                    {BLOCKER_GIFS[b] && (
                      <img
                        src={BLOCKER_GIFS[b]}
                        alt=""
                        aria-hidden="true"
                        className="inline-gif-icon xs"
                      />
                    )}
                    <span>{b}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col">
              <div>
                <h3>Energy</h3>
                <div className="chip-row">
                  {ENERGY_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      className={`chip pill-with-gif ${energyLevel === opt.value ? "active" : ""}`}
                      onClick={() => onEnergyChange(opt.value)}
                      title={opt.hint}
                    >
                      {ENERGY_GIFS[opt.value] && (
                        <img
                          src={ENERGY_GIFS[opt.value]}
                          alt=""
                          aria-hidden="true"
                          className="inline-gif-icon xs"
                        />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3>Time Available</h3>
                <div className="chip-row">
                  {TIME_OPTIONS.map((mins) => (
                    <button
                      type="button"
                      key={mins}
                      className={`chip ${availableMinutes === mins ? "active" : ""}`}
                      onClick={() => onMinutesChange(mins)}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="two-col" style={{ marginTop: "0.75rem" }}>
              <label className="planner-field">
                <span>Response Language (this check-in)</span>
                <select
                  value={replyLanguage}
                  onChange={(e) => setReplyLanguage(e.target.value)}
                >
                  <option value="match">Auto-match my language</option>
                  {SARVAM_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native} ({l.name})
                    </option>
                  ))}
                </select>
              </label>

              {profile && onUpdateProfile && (
                <>
                  <label className="planner-field">
                    <span>Your Name (optional)</span>
                    <input
                      type="text"
                      placeholder="So your coach speaks personally"
                      value={profile.name || ""}
                      onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                    />
                  </label>
                  <label className="planner-field">
                    <span>Life Stage / Tone</span>
                    <select
                      value={profile.ageGroup || "everyone"}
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
                      value={profile.pace || "balanced"}
                      onChange={(e) => onUpdateProfile({ ...profile, pace: e.target.value })}
                    >
                      {PACE_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>
          </div>
        )}

        <div className="serene-actions">
          <button
            className="primary-btn serene-cta"
            type="submit"
            disabled={loading || transcribing || translating}
          >
            {loading ? "Listening quietly..." : "Understand My Problem →"}
          </button>

          <div className="serene-sub-actions">
            <button
              type="button"
              className="sub-cta sub-cta-paths"
              onClick={onBrowsePaths}
            >
              <span>Browse all 25 paths (explore)</span>
              <svg
                className="btn-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2.5" width="15" height="11.5" rx="2.2" />
                <rect x="4.5" y="5" width="3" height="2.6" rx="0.6" fill="currentColor" stroke="none" opacity="0.55" />
                <rect x="9.5" y="5" width="3" height="2.6" rx="0.6" fill="currentColor" stroke="none" opacity="0.55" />
                <rect x="4.5" y="9.1" width="3" height="2.6" rx="0.6" fill="currentColor" stroke="none" opacity="0.55" />
                <circle cx="13.3" cy="11.2" r="2.2" stroke="currentColor" strokeWidth="1.2" opacity="0.45" />
                <path
                  d="M12.2 17.2V11.2a1.3 1.3 0 0 1 2.6 0v3.1h1.7a2.1 2.1 0 0 1 2.1 2.1v1.2a3.7 3.7 0 0 1-3.7 3.7h-1.8a3.5 3.5 0 0 1-2.9-1.55l-1.55-2.35a1.2 1.2 0 0 1 2-1.3l1.55 1.1Z"
                  fill="var(--surface-solid, #fff)"
                />
              </svg>
            </button>
            <button
              type="button"
              className="sub-cta sub-cta-coach"
              onClick={onOpenChat}
            >
              <span>Talk with Peace Coach</span>
              <svg
                className="btn-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1.1-4.4A8 8 0 1 1 21 12Z" />
                <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" strokeWidth="2.2" />
              </svg>
            </button>
          </div>
        </div>
      </form>

      {/* Calm Single-Line Live Progress Pill (Full 5-card StatsBar lives on Dashboard) */}
      <div className="progress-pill-bar" aria-label="Live progress summary">
        {statsLoading ? (
          <span className="muted small">Syncing your progress...</span>
        ) : (
          <>
            <button type="button" className="mini-stat mini-stat-with-gif" onClick={() => onSelectStat?.("wins")}>
              <img src="/gifs/strategies/non_zero_day.gif" alt="" aria-hidden="true" className="inline-gif-icon xs" />
              <span><strong>{wins}</strong> wins</span>
            </button>
            <button type="button" className="mini-stat mini-stat-with-gif" onClick={() => onSelectStat?.("journeys")}>
              <img src="/gifs/strategies/values_compass.gif" alt="" aria-hidden="true" className="inline-gif-icon xs" />
              <span><strong>{journeys}</strong> journeys</span>
            </button>
            <button type="button" className="mini-stat mini-stat-with-gif" onClick={() => onSelectStat?.("minutes")}>
              <img src="/gifs/strategies/pomodoro.gif" alt="" aria-hidden="true" className="inline-gif-icon xs" />
              <span><strong>{minutes}m</strong> focus</span>
            </button>
            <button type="button" className="mini-stat mini-stat-with-gif" onClick={() => onSelectStat?.("streak")}>
              <img src="/gifs/strategies/five_second_launch.gif" alt="" aria-hidden="true" className="inline-gif-icon xs" />
              <span><strong>{streak}d</strong> streak</span>
            </button>
          </>
        )}
      </div>

      {/* Compact Boxer-in-Ring Corner Companion */}
      <button
        type="button"
        className="card corner-card"
        onClick={onOpenNudges}
        aria-label="Open focus nudge GIFs"
      >
        <img
          src="/gifs/fighter-ring.gif"
          alt="Animated boxer in the ring — Stay in the Ring, One Clean Step"
          className="corner-gif"
        />
        <span className="corner-copy">
          <span className="step-eyebrow" style={{ margin: 0 }}>In Your Corner</span>
          <strong>Stay calm. Throw one clean step.</strong>
          <span className="muted small">
            Drifting or under pressure? Tap to open Stay Sharp →
          </span>
        </span>
      </button>
    </div>
  );
}
