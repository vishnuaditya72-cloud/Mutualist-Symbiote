import { useState, useEffect, useCallback, useMemo } from "react";
import { apiFetch } from "../api.js";
import { logger } from "../logger.js";
import { useAudioRecorder } from "../hooks/useAudioRecorder.js";
import { useSpeechPlayer } from "../hooks/useSpeechPlayer.js";
import {
  SARVAM_LANGUAGES,
  STT_MODES,
  TTS_MODELS,
  TTS_SPEAKERS,
  TRANSFORM_TASKS,
  formatLanguageLabel,
  LANGUAGE_MAP,
} from "../data/languages.js";

export function NotesVoiceStudio({
  globalLanguage = "en-IN",
  onChangeGlobalLanguage,
  speechPlayer: sharedSpeechPlayer,
  onUseNoteAsCheckIn,
}) {
  const localSpeechPlayer = useSpeechPlayer();
  const player = sharedSpeechPlayer || localSpeechPlayer;
  const [notes, setNotes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [noteLang, setNoteLang] = useState(globalLanguage);
  const [pinned, setPinned] = useState(false);

  const [toolTab, setToolTab] = useState("stt"); // stt | tts | sts | text
  const [targetLang, setTargetLang] = useState(globalLanguage === "en-IN" ? "hi-IN" : "en-IN");
  const [sttLang, setSttLang] = useState("unknown");
  const [sttMode, setSttMode] = useState("transcribe");
  const [ttsModel, setTtsModel] = useState("bulbul:v4-flash");
  const [speaker, setSpeaker] = useState(TTS_SPEAKERS["bulbul:v4-flash"][0].id);
  const [transformTask, setTransformTask] = useState("polish");
  const [stsTransform, setStsTransform] = useState("translate");
  const [translateMode, setTranslateMode] = useState("formal");

  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [resultText, setResultText] = useState("");
  const [resultMeta, setResultMeta] = useState("");
  const ttsAudioUrl = player.audioUrl;

  const recorder = useAudioRecorder();

  useEffect(() => {
    setNoteLang(globalLanguage);
  }, [globalLanguage]);

  useEffect(() => {
    const list = TTS_SPEAKERS[ttsModel] || [];
    if (list.length && !list.some((s) => s.id === speaker)) {
      setSpeaker(list[0].id);
    }
  }, [ttsModel, speaker]);

  const loadNotes = useCallback(async () => {
    try {
      const data = await apiFetch("/notes", {}, "notes_list");
      setNotes(data.notes || []);
    } catch (err) {
      setError(err.message || "Could not load notes.");
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const selectNote = useCallback((note) => {
    setSelectedId(note.id);
    setTitle(note.title || "");
    setContent(note.content || "");
    setTags(note.tags || "");
    setNoteLang(note.languageCode || "en-IN");
    setPinned(Boolean(note.pinned));
    setNotice("");
    setError("");
  }, []);

  const startNewNote = useCallback(() => {
    setSelectedId(null);
    setTitle("");
    setContent("");
    setTags("");
    setNoteLang(globalLanguage);
    setPinned(false);
    setNotice("");
    setError("");
  }, [globalLanguage]);

  const handleSaveNote = useCallback(async () => {
    setError("");
    setNotice("");
    setBusy("save");
    try {
      const payload = {
        title: title.trim() || "Untitled Note",
        content,
        languageCode: noteLang,
        tags: tags.trim(),
        pinned,
      };
      if (selectedId) {
        const data = await apiFetch(
          `/notes/${selectedId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
          "note_update"
        );
        setNotes((prev) => prev.map((n) => (n.id === data.note.id ? data.note : n)));
        setNotice("Note updated.");
      } else {
        const data = await apiFetch(
          "/notes",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
          "note_create"
        );
        setSelectedId(data.note.id);
        setNotes((prev) => [data.note, ...prev]);
        setNotice("Note created and saved to MySQL.");
      }
    } catch (err) {
      setError(err.message || "Could not save note.");
    } finally {
      setBusy("");
    }
  }, [content, noteLang, pinned, selectedId, tags, title]);

  const handleDeleteNote = useCallback(async () => {
    if (!selectedId) return;
    setError("");
    setBusy("delete");
    try {
      await apiFetch(`/notes/${selectedId}`, { method: "DELETE" }, "note_delete");
      setNotes((prev) => prev.filter((n) => n.id !== selectedId));
      startNewNote();
      setNotice("Note deleted.");
    } catch (err) {
      setError(err.message || "Could not delete note.");
    } finally {
      setBusy("");
    }
  }, [selectedId, startNewNote]);

  // 1. Speech-to-Text (saaras:v4)
  const handleRunSTT = useCallback(async () => {
    if (!recorder.audioBase64) {
      setError("Record audio or upload a file first.");
      return;
    }
    setError("");
    setNotice("");
    setBusy("stt");
    try {
      const data = await apiFetch(
        "/voice/stt",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: recorder.audioBase64,
            mimeType: recorder.mimeType,
            filename: recorder.filename,
            languageCode: sttLang,
            mode: sttMode,
          }),
        },
        "voice_stt"
      );
      setResultText(data.transcript || "");
      setResultMeta(
        `STT • ${data.model} • mode=${data.mode} • detected=${data.languageCode}`
      );
      setNotice("Transcribed successfully! Click 'Append to Note' to add it.");
    } catch (err) {
      logger.error("STT failed", { step: "voice_stt", error: err });
      setError(err.message || "Speech-to-text failed.");
    } finally {
      setBusy("");
    }
  }, [recorder.audioBase64, recorder.filename, recorder.mimeType, sttLang, sttMode]);

  // 2. Text-to-Speech (single-voice, cached, abortable — zero overlapping voices!)
  const handleRunTTS = useCallback(
    async (textOverride, id = "note-tts") => {
      const textToSpeak = typeof textOverride === "string" ? textOverride : content || resultText;
      if (!textToSpeak.trim()) {
        setError("Write some text in the note editor first.");
        return;
      }
      setError("");
      setNotice("");
      setBusy("tts");
      try {
        const res = await player.speak({
          id,
          text: textToSpeak.trim(),
          languageCode: typeof textOverride === "string" ? targetLang : noteLang,
          model: ttsModel,
          speaker,
          autoPlay: true,
          onError: (msg) => setError(msg),
        });
        if (res?.stopped) {
          setNotice("Playback stopped.");
        } else if (res?.url) {
          setResultMeta(
            res.cached ? "TTS served from cache (0 Sarvam tokens used)" : `TTS • ${ttsModel} • ${speaker}`
          );
          setNotice(
            res.cached
              ? "Playing cached audio (0 tokens spent)!"
              : "Playing synthesized audio!"
          );
        }
      } finally {
        setBusy("");
      }
    },
    [content, noteLang, player, resultText, speaker, targetLang, ttsModel]
  );

  // 3. Text-to-Text Translation (sarvam-translate:v1 / mayura:v1)
  const handleTranslate = useCallback(async () => {
    if (!content.trim()) {
      setError("Write some text in your note to translate.");
      return;
    }
    setError("");
    setNotice("");
    setBusy("translate");
    try {
      const data = await apiFetch(
        "/voice/translate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: content.trim(),
            sourceLanguage: noteLang,
            targetLanguage: targetLang,
            mode: translateMode,
          }),
        },
        "voice_translate"
      );
      setResultText(data.translatedText || "");
      setResultMeta(
        `Translate • ${data.model} • ${data.sourceLanguageCode} → ${data.targetLanguageCode}`
      );
      setNotice("Translated! Replace or append it to your note, or speak it aloud.");
    } catch (err) {
      logger.error("Translation failed", { step: "voice_translate", error: err });
      setError(err.message || "Translation failed.");
    } finally {
      setBusy("");
    }
  }, [content, noteLang, targetLang, translateMode]);

  // 4. Text-to-Text AI Transform (sarvam-105b)
  const handleTransform = useCallback(async () => {
    if (!content.trim()) {
      setError("Write some text in your note to transform.");
      return;
    }
    setError("");
    setNotice("");
    setBusy("transform");
    try {
      const data = await apiFetch(
        "/voice/transform",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: content.trim(),
            task: transformTask,
            targetLanguage: targetLang,
          }),
        },
        "voice_transform"
      );
      setResultText(data.outputText || "");
      setResultMeta(`Text-to-Text • ${data.model} • task=${data.task} • ${data.languageCode}`);
      setNotice("Transformed successfully!");
    } catch (err) {
      logger.error("Transform failed", { step: "voice_transform", error: err });
      setError(err.message || "Text transformation failed.");
    } finally {
      setBusy("");
    }
  }, [content, targetLang, transformTask]);

  // 5. Full Speech-to-Speech Pipeline
  const handleRunSTS = useCallback(async () => {
    if (!recorder.audioBase64) {
      setError("Record audio or upload a file first.");
      return;
    }
    setError("");
    setNotice("");
    setBusy("sts");
    try {
      const data = await apiFetch(
        "/voice/speech-to-speech",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: recorder.audioBase64,
            mimeType: recorder.mimeType,
            filename: recorder.filename,
            sourceLanguage: sttLang,
            targetLanguage: targetLang,
            transformTask: stsTransform,
            ttsModel,
            speaker,
          }),
        },
        "voice_sts"
      );
      setResultText(`Heard (${data.detectedLanguage}):\n${data.transcript}\n\nOutput (${data.targetLanguage}):\n${data.outputText}`);
      setResultMeta(
        `STS • STT=${data.models?.stt} → Text=${data.models?.text} → TTS=${data.models?.tts || "unavailable"}`
      );
      if (data.audioBase64) {
        await player.loadExternalAudio(data.audioBase64, data.mimeType || "audio/wav", "sts", true);
        setNotice("Speech-to-Speech complete! Playing audio.");
      } else {
        setNotice(data.ttsWarning || "Speech transcribed & transformed.");
      }
    } catch (err) {
      logger.error("STS failed", { step: "voice_sts", error: err });
      setError(err.message || "Speech-to-speech failed.");
    } finally {
      setBusy("");
    }
  }, [
    player,
    recorder.audioBase64,
    recorder.filename,
    recorder.mimeType,
    speaker,
    stsTransform,
    sttLang,
    targetLang,
    ttsModel,
  ]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        (n.title || "").toLowerCase().includes(q) ||
        (n.content || "").toLowerCase().includes(q) ||
        (n.tags || "").toLowerCase().includes(q)
    );
  }, [notes, search]);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const targetMeta = LANGUAGE_MAP.get(targetLang);
  const noteMeta = LANGUAGE_MAP.get(noteLang);

  return (
    <div className="stack">
      {/* Studio Banner */}
      <div className="card">
        <div className="row-between wrap">
          <div>
            <div className="step-eyebrow eyebrow-with-icon">
              <img src="/gifs/strategies/ugly_first_draft.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
              <span>Sarvam Flagship Suite • All 23 Languages</span>
            </div>
            <h2>Notes & Voice Studio</h2>
            <p className="muted small" style={{ margin: 0 }}>
              Record audio, transcribe with <strong>saaras:v4</strong>, translate with{" "}
              <strong>sarvam-translate:v1</strong> / <strong>mayura:v1</strong>, transform with{" "}
              <strong>sarvam-105b</strong>, and speak with <strong>bulbul:v4-flash</strong>.
            </p>
          </div>
          <button type="button" className="primary-btn" onClick={startNewNote}>
            + New Note
          </button>
        </div>

        {(error || recorder.recordError) && (
          <div className="error-banner" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
            <span>{error || recorder.recordError}</span>
            <button
              type="button"
              className="dismiss-btn"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}
        {notice && (
          <div className="info-banner" style={{ marginTop: "0.9rem" }}>
            {notice}
          </div>
        )}
      </div>

      {/* Main Split: Notes Sidebar + Editor */}
      <div className="studio-layout">
        <aside className="card notes-sidebar">
          <h3 className="eyebrow-with-icon">
            <img src="/gifs/strategies/mind_sweep.gif" alt="" aria-hidden="true" className="inline-gif-icon sm" />
            <span>Saved Notes ({filteredNotes.length})</span>
          </h3>
          <input
            type="search"
            placeholder="Search notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="notes-list">
            {filteredNotes.length === 0 ? (
              <p className="muted small">No notes yet. Write or dictate your first note!</p>
            ) : (
              filteredNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`note-item ${selectedId === n.id ? "active" : ""}`}
                  onClick={() => selectNote(n)}
                >
                  <div className="row-between">
                    <strong>
                      {n.pinned ? "📌 " : ""}
                      {n.title}
                    </strong>
                    <span className="badge subtle">{n.languageCode}</span>
                  </div>
                  <p className="muted small note-preview">
                    {(n.content || "Empty note").slice(0, 72)}
                  </p>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="card note-editor">
          <div className="row-between wrap">
            <span className="badge">{wordCount} words</span>
            <div className="action-row wrap">
              <label className="pin-toggle small">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                />
                Pin
              </label>
              <select
                value={noteLang}
                onChange={(e) => {
                  setNoteLang(e.target.value);
                  if (onChangeGlobalLanguage) onChangeGlobalLanguage(e.target.value);
                }}
                aria-label="Note language"
                style={{ width: "auto" }}
              >
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name}){l.core11 ? " • 🔊" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            className="note-title-input"
            placeholder="Note title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            rows={8}
            placeholder={`Write, paste, or dictate your thoughts in ${noteMeta?.name || noteLang}...`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <input
            type="text"
            placeholder="Tags (comma-separated, e.g., work, study, calm)"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />

          <div className="action-row wrap" style={{ marginTop: "0.85rem" }}>
            <button
              type="button"
              className="primary-btn"
              onClick={handleSaveNote}
              disabled={busy === "save"}
            >
              {busy === "save" ? "Saving..." : selectedId ? "Save Changes" : "Save Note"}
            </button>
            {onUseNoteAsCheckIn && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onUseNoteAsCheckIn(content || title)}
                disabled={!content.trim() && !title.trim()}
              >
                Turn Into Action Journey →
              </button>
            )}
            {selectedId && (
              <button
                type="button"
                className="resolve-btn"
                onClick={handleDeleteNote}
                disabled={busy === "delete"}
              >
                {busy === "delete" ? "Deleting..." : "Delete"}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Audio Recorder & Sarvam Voice/Text Mode Switcher */}
      <div className="card">
        <div className="mode-tabs" style={{ justifyContent: "flex-start" }}>
          {[
            { id: "stt", label: "🎤 Speech → Text (saaras:v4)" },
            { id: "tts", label: "🔊 Text → Speech (bulbul:v4)" },
            { id: "sts", label: "🔁 Speech → Speech" },
            { id: "text", label: "🌐 Text → Text & Translate" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={toolTab === tab.id ? "active" : ""}
              onClick={() => setToolTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Shared Recorder for STT & STS */}
        {(toolTab === "stt" || toolTab === "sts") && (
          <div className="recorder-box">
            <div className="action-row wrap">
              <button
                type="button"
                className={recorder.isRecording ? "danger-btn" : "primary-btn"}
                onClick={recorder.isRecording ? recorder.stopRecording : recorder.startRecording}
              >
                {recorder.isRecording
                  ? `⏹ Stop Recording (${recorder.elapsedSec}s)`
                  : "● Record Microphone"}
              </button>
              <label className="secondary-btn file-btn">
                Upload Audio File
                <input
                  type="file"
                  accept="audio/*"
                  hidden
                  onChange={(e) => recorder.loadAudioFile(e.target.files?.[0])}
                />
              </label>
              {recorder.audioUrl && (
                <button type="button" className="resolve-btn" onClick={recorder.clearAudio}>
                  Clear Audio
                </button>
              )}
            </div>
            {recorder.audioUrl && (
              <audio controls src={recorder.audioUrl} className="audio-player" />
            )}
          </div>
        )}

        {/* STT Panel */}
        {toolTab === "stt" && (
          <div className="voice-controls">
            <label className="planner-field">
              <span>Spoken Language (23 supported)</span>
              <select value={sttLang} onChange={(e) => setSttLang(e.target.value)}>
                <option value="unknown">Auto-Detect Language</option>
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name})
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Output Mode</span>
              <select value={sttMode} onChange={(e) => setSttMode(e.target.value)}>
                {STT_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={handleRunSTT}
              disabled={busy === "stt" || !recorder.audioBase64}
            >
              {busy === "stt" ? "Transcribing..." : "Transcribe With saaras:v4"}
            </button>
          </div>
        )}

        {/* TTS Panel */}
        {toolTab === "tts" && (
          <div className="voice-controls">
            <label className="planner-field">
              <span>Model</span>
              <select value={ttsModel} onChange={(e) => setTtsModel(e.target.value)}>
                {TTS_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Voice Speaker</span>
              <select value={speaker} onChange={(e) => setSpeaker(e.target.value)}>
                {(TTS_SPEAKERS[ttsModel] || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={() => handleRunTTS(undefined, "note-tts")}
              disabled={!content.trim()}
            >
              {player.loadingId === "note-tts"
                ? "Synthesizing..."
                : player.speakingId === "note-tts"
                  ? "⏹ Stop Playback"
                  : `Speak Note (${noteLang})`}
            </button>
            {!noteMeta?.core11 && (
              <p className="muted small" style={{ gridColumn: "1 / -1" }}>
                Note: Bulbul TTS supports the 11 core languages marked with 🔊. Switch language above or translate first to hear voice playback.
              </p>
            )}
          </div>
        )}

        {/* STS Panel */}
        {toolTab === "sts" && (
          <div className="voice-controls">
            <label className="planner-field">
              <span>Input Language</span>
              <select value={sttLang} onChange={(e) => setSttLang(e.target.value)}>
                <option value="unknown">Auto-Detect</option>
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name})
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Middle Step</span>
              <select value={stsTransform} onChange={(e) => setStsTransform(e.target.value)}>
                <option value="translate">Translate Speech</option>
                {TRANSFORM_TASKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Output Voice Language</span>
              <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name}){l.core11 ? " • 🔊" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Voice Speaker ({ttsModel})</span>
              <select value={speaker} onChange={(e) => setSpeaker(e.target.value)}>
                {(TTS_SPEAKERS[ttsModel] || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={handleRunSTS}
              disabled={busy === "sts" || !recorder.audioBase64}
            >
              {busy === "sts" ? "Running STS Pipeline..." : "Run Speech → Speech"}
            </button>
          </div>
        )}

        {/* Text-to-Text Panel */}
        {toolTab === "text" && (
          <div className="voice-controls">
            <label className="planner-field">
              <span>Target Language (All 23)</span>
              <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
                {SARVAM_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name}){l.core11 ? " • 🔊" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="planner-field">
              <span>Translation Tone</span>
              <select value={translateMode} onChange={(e) => setTranslateMode(e.target.value)}>
                <option value="formal">Formal</option>
                <option value="modern-colloquial">Modern Colloquial</option>
                <option value="classic-colloquial">Classic Colloquial</option>
                <option value="code-mixed">Code-Mixed</option>
              </select>
            </label>
            <label className="planner-field">
              <span>AI Text Transform (sarvam-105b)</span>
              <select value={transformTask} onChange={(e) => setTransformTask(e.target.value)}>
                {TRANSFORM_TASKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="action-row wrap">
              <button
                type="button"
                className="primary-btn"
                onClick={handleTranslate}
                disabled={busy === "translate" || !content.trim()}
              >
                {busy === "translate" ? "Translating..." : `Translate → ${targetMeta?.name || targetLang}`}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={handleTransform}
                disabled={busy === "transform" || !content.trim()}
              >
                {busy === "transform" ? "Transforming..." : "Transform Note"}
              </button>
            </div>
          </div>
        )}

        {/* Output Preview & Audio Playback */}
        {(resultText || ttsAudioUrl) && (
          <div className="voice-output">
            <div className="row-between wrap">
              <strong>Result</strong>
              {resultMeta && <span className="badge subtle">{resultMeta}</span>}
            </div>
            {ttsAudioUrl && (
              <div className="action-row wrap" style={{ marginTop: "0.5rem" }}>
                <audio
                  controls
                  src={ttsAudioUrl}
                  className="audio-player"
                  onPlay={() => player.stop()}
                />
                <a href={ttsAudioUrl} download="sarvam-voice.wav" className="secondary-btn">
                  Download WAV
                </a>
              </div>
            )}
            {resultText && (
              <>
                <textarea rows={5} value={resultText} onChange={(e) => setResultText(e.target.value)} />
                <div className="action-row wrap">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setContent((prev) => (prev.trim() ? `${prev}\n\n${resultText}` : resultText));
                      setNotice("Appended result to active note.");
                    }}
                  >
                    Append to Note
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setContent(resultText);
                      setNotice("Replaced note content.");
                    }}
                  >
                    Replace Note
                  </button>
                  {targetMeta?.core11 && (
                    <button
                      type="button"
                      className="success-btn"
                      onClick={() => handleRunTTS(resultText, "result-tts")}
                    >
                      {player.loadingId === "result-tts"
                        ? "⏳ Loading..."
                        : player.speakingId === "result-tts"
                          ? "⏹ Stop Result Audio"
                          : `🔊 Speak Result (${formatLanguageLabel(targetLang)})`}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
