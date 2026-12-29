import { useState, useEffect, useCallback, useMemo } from "react";
import { apiFetch } from "./api.js";
import { logger } from "./logger.js";
import { useLocalStorage } from "./hooks/useLocalStorage.js";
import { useAnimeTheme } from "./hooks/useAnimeTheme.js";
import { useSpeechPlayer } from "./hooks/useSpeechPlayer.js";
import { useVoiceAssistant } from "./hooks/useVoiceAssistant.js";
import { BLOCKERS, FRAMEWORK_MAP } from "./data/frameworks.js";
import {
  DEFAULT_PROFILE,
  getAgeProfile,
  computePeaceScore,
  getPeaceLevelLabel,
} from "./data/personalization.js";
import { Navbar } from "./components/Navbar.jsx";
import { AnimeStage } from "./components/AnimeStage.jsx";
import { CheckInPage } from "./components/CheckInPage.jsx";
import { InsightScreen } from "./components/InsightScreen.jsx";
import { NotesVoiceStudio } from "./components/NotesVoiceStudio.jsx";
import { PeaceCoachChat } from "./components/PeaceCoachChat.jsx";
import { FrameworkPickerPage } from "./components/FrameworkPickerPage.jsx";
import { JourneyWorkspace } from "./components/JourneyWorkspace.jsx";
import { PomodoroStudioPage } from "./components/PomodoroStudioPage.jsx";
import { EvidenceDashboard } from "./components/EvidenceDashboard.jsx";
import { QuickGuideModal } from "./components/QuickGuideModal.jsx";
import { FocusNudge } from "./components/FocusNudge.jsx";
import "./App.css";

export default function App() {
  const [view, setView] = useState("checkin"); // checkin | chat | paths | journey | pomodoro | dashboard
  const [selectedBlocker, setSelectedBlocker] = useState(BLOCKERS[0]);
  const [brainDump, setBrainDump] = useState("");
  const [energyLevel, setEnergyLevel] = useState("medium");
  const [availableMinutes, setAvailableMinutes] = useState(25);

  // Persisted personalization state (chat is always in-memory & stateless per turn)
  const [profile, setProfile] = useLocalStorage("ac_profile_v1", DEFAULT_PROFILE);
  const [chatMessages, setChatMessages] = useState([]);
  const resetChatMessages = useCallback(() => setChatMessages([]), []);
  const [breathRounds, setBreathRounds] = useLocalStorage("ac_breath_rounds_v1", 0);
  const [lockedThemeId, setLockedThemeId] = useLocalStorage("ac_theme_v1", "auto");
  const [themeAffinity, setThemeAffinity] = useLocalStorage("ac_theme_affinity_v1", {});
  const [globalLanguage, setGlobalLanguage] = useLocalStorage("ac_lang_v1", "en-IN");
  const [guideSeen, setGuideSeen] = useLocalStorage("ac_guide_seen_v1", false);
  const [guideOpen, setGuideOpen] = useState(() => !guideSeen);
  const [nudgeManualOpen, setNudgeManualOpen] = useState(false);
  const speechPlayer = useSpeechPlayer();

  const handleCloseGuide = useCallback(() => {
    setGuideOpen(false);
    setGuideSeen(true);
  }, [setGuideSeen]);

  const [loading, setLoading] = useState(false);
  const [loadingFrameworkId, setLoadingFrameworkId] = useState(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [statsLoading, setStatsLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState(null);
  const [focusSection, setFocusSection] = useState(null);
  const [error, setError] = useState("");
  const [scopeHint, setScopeHint] = useState(null);
  const [aiWarning, setAiWarning] = useState("");

  const [session, setSession] = useState(null);
  const [grounding, setGrounding] = useState("");
  const [tasks, setTasks] = useState([]);
  const [allDone, setAllDone] = useState(false);

  const [pomoSummary, setPomoSummary] = useState({
    todayCount: 0,
    todayMinutes: 0,
    totalCount: 0,
    totalMinutes: 0,
    recentBlocks: [],
  });
  const [evidence, setEvidence] = useState({
    wins: [],
    worries: [],
    recentSessions: [],
    stats: {},
  });

  const ageProfile = useMemo(() => getAgeProfile(profile.ageGroup), [profile.ageGroup]);

  const peaceScore = useMemo(
    () =>
      computePeaceScore({
        breathRounds,
        wins: evidence.stats?.totalWins ?? evidence.wins.length,
        focusMinutes:
          evidence.stats?.totalFocusMinutes ?? pomoSummary.totalMinutes ?? 0,
        completedJourneys: evidence.stats?.completedJourneys ?? 0,
      }),
    [breathRounds, evidence, pomoSummary.totalMinutes]
  );

  const peaceLabel = useMemo(() => getPeaceLevelLabel(peaceScore), [peaceScore]);

  const activeFrameworkName = session?.selectedFramework
    ? FRAMEWORK_MAP.get(session.selectedFramework)?.name
    : "";

  const latestChatUserText = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
      if (chatMessages[i]?.role === "user") return chatMessages[i].content;
    }
    return "";
  }, [chatMessages]);

  // Dynamically evolves entire app theme from prompt / chat / blocker / framework + learned affinity — ZERO API calls!
  const activeTheme = useAnimeTheme({
    lockedThemeId,
    text:
      view === "chat"
        ? latestChatUserText
        : brainDump || session?.coreFocus || "",
    blocker: selectedBlocker,
    frameworkId: session?.selectedFramework || "",
    view: allDone && view === "journey" ? "dashboard" : view,
    affinity: themeAffinity,
  });

  const boostThemeAffinity = useCallback(
    (themeId, amount = 1) => {
      if (!themeId || themeId === "auto") return;
      setThemeAffinity((prev) => ({
        ...prev,
        [themeId]: Math.min(99, (Number(prev[themeId]) || 0) + amount),
      }));
    },
    [setThemeAffinity]
  );

  const handleSelectTheme = useCallback(
    (themeId) => {
      setLockedThemeId(themeId);
      if (themeId !== "auto") boostThemeAffinity(themeId, 1);
    },
    [boostThemeAffinity, setLockedThemeId]
  );

  const loadPomodoroSummary = useCallback(async ({ silent = false } = {}) => {
    try {
      const data = await apiFetch("/focus-blocks/summary", {}, "focus_summary");
      setPomoSummary(data);
    } catch (err) {
      logger.error("Failed loading Pomodoro summary", {
        step: "focus_summary",
        error: err,
      });
      if (!silent) {
        setError(err.message || "Could not load Pomodoro summary.");
      }
    }
  }, []);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    setStatsLoading(true);
    try {
      const data = await apiFetch("/evidence", {}, "evidence_open");
      setEvidence({
        wins: data.wins || [],
        worries: data.worries || [],
        recentSessions: data.recentSessions || [],
        stats: data.stats || {},
      });
      setLastSynced(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
    } catch (err) {
      logger.error("Failed loading dashboard", {
        step: "evidence_open",
        error: err,
      });
      if (!silent) {
        setError(err.message || "Could not load dashboard.");
      }
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // Load live stats immediately on first screen mount
  useEffect(() => {
    loadDashboard({ silent: true });
    loadPomodoroSummary({ silent: true });
  }, [loadDashboard, loadPomodoroSummary]);

  const handleRefreshStats = useCallback(async () => {
    setError("");
    await Promise.all([loadDashboard(), loadPomodoroSummary()]);
  }, [loadDashboard, loadPomodoroSummary]);

  const handleSelectStat = useCallback(
    async (statId) => {
      setError("");
      if (statId === "wins") {
        setFocusSection("wins");
        await loadDashboard();
        setView("dashboard");
      } else if (statId === "journeys") {
        setFocusSection("journeys");
        await loadDashboard();
        setView("dashboard");
      } else if (statId === "sprints" || statId === "minutes") {
        await loadPomodoroSummary();
        setView("pomodoro");
      } else if (statId === "streak") {
        setView("chat");
      }
    },
    [loadDashboard, loadPomodoroSummary]
  );

  const applySessionState = useCallback((nextSession, groundingText) => {
    const nextTasks = nextSession.tasks || [];
    setSession(nextSession);
    setGrounding(groundingText || nextSession.groundingExercise || "");
    setTasks(nextTasks);
    setAllDone(
      nextTasks.length > 0 && nextTasks.every((t) => t.status === "COMPLETED")
    );
  }, []);

  const handleNavigate = useCallback(
    async (nextView) => {
      setError("");
      speechPlayer.stop();
      if (nextView === "pomodoro") await loadPomodoroSummary();
      if (nextView === "dashboard") await loadDashboard();
      setView(nextView);
    },
    [loadDashboard, loadPomodoroSummary, speechPlayer]
  );

  const handleBreathRound = useCallback(() => {
    setBreathRounds((r) => r + 1);
    logger.info("Calm breath round completed", { step: "breath_round" });
  }, [setBreathRounds]);

  const handleStartCheckIn = useCallback(
    async (e, langOptions = {}) => {
      if (e?.preventDefault) e.preventDefault();
      const textToSend = (langOptions.textOverride ?? brainDump).trim();
      if (!textToSend) {
        logger.warn("Blocked empty brain dump submit", {
          step: "checkin_validation",
        });
        setError(
          "Please write or speak what is on your mind first, or talk to Peace Coach / browse the paths."
        );
        return;
      }
      setError("");
      setScopeHint(null);
      setAiWarning("");
      setLoading(true);
      try {
        const data = await apiFetch(
          "/coach/start",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              selectedBlocker,
              brainDump: textToSend,
              energyLevel,
              availableMinutes,
              inputLanguage: langOptions.inputLanguage || "auto",
              replyLanguage: langOptions.replyLanguage || "match",
            }),
          },
          "coach_start"
        );
        applySessionState(data.session, data.groundingExercise);
        setView("insight");
      } catch (err) {
        logger.error("Failed starting AI check-in", {
          step: "coach_start",
          error: err,
        });
        if (err.outOfScope) {
          setScopeHint({
            message: err.message,
            examples: err.examples || [],
          });
        } else {
          setError(err.message || "Could not analyze check-in.");
        }
      } finally {
        setLoading(false);
      }
    },
    [applySessionState, availableMinutes, brainDump, energyLevel, selectedBlocker]
  );

  const handleChooseFramework = useCallback(
    async (frameworkId, customGoal) => {
      setError("");
      setScopeHint(null);
      setAiWarning("");
      setLoading(true);
      setLoadingFrameworkId(frameworkId);
      try {
        if (session?.id && !session.safetyTriggered) {
          const data = await apiFetch(
            `/sessions/${session.id}/choose-framework`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ frameworkId, tailorWithAI: true }),
            },
            "choose_framework"
          );
          applySessionState(data.session);
          if (data.aiWarning) setAiWarning(data.aiWarning);
        } else {
          const data = await apiFetch(
            "/sessions/direct",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                frameworkId,
                coreFocus: customGoal || brainDump || "",
                selectedBlocker,
                energyLevel,
                availableMinutes,
              }),
            },
            "session_direct"
          );
          applySessionState(data.session, data.groundingExercise);
        }
        setView("journey");
      } catch (err) {
        logger.error("Failed choosing framework", {
          step: "choose_framework",
          frameworkId,
          error: err,
        });
        setError(err.message || "Could not start selected productivity path.");
      } finally {
        setLoading(false);
        setLoadingFrameworkId(null);
      }
    },
    [applySessionState, availableMinutes, brainDump, energyLevel, selectedBlocker, session]
  );

  const handleSendChat = useCallback(
    async (text, { inputLanguage = "auto", replyLanguage = "match" } = {}) => {
      setError("");
      const userMsg = {
        role: "user",
        content: text,
        languageCode: inputLanguage !== "auto" && inputLanguage !== "unknown" ? inputLanguage : undefined,
      };
      const nextHistory = [...chatMessages, userMsg];
      setChatMessages(nextHistory);
      setChatLoading(true);

      try {
        // Treat every chat message as a brand-new, first-time user (no prior history, profile, or focus)
        const data = await apiFetch(
          "/coach/chat",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: text,
              history: [],
              profile: {},
              activeFocus: "",
              freshUser: true,
              inputLanguage,
              replyLanguage,
            }),
          },
          "coach_chat"
        );
        setChatMessages([
          ...nextHistory,
          {
            role: "assistant",
            content: data.reply,
            languageCode: data.detectedLanguage || (replyLanguage !== "match" ? replyLanguage : undefined),
            suggestedActions: data.suggestedActions || [],
            adaptiveFallback: Boolean(data.adaptiveFallback),
          },
        ]);
        return data.reply;
      } catch (err) {
        logger.error("Failed sending coach chat", {
          step: "coach_chat",
          error: err,
        });
        setError(err.message || "Could not reach Peace Coach.");
        return "";
      } finally {
        setChatLoading(false);
      }
    },
    [chatMessages]
  );

  const handleChatQuickAction = useCallback(
    async (action) => {
      if (!action) return;
      if (action.type === "view") {
        await handleNavigate(action.target);
      } else if (action.type === "framework") {
        await handleChooseFramework(action.target, session?.coreFocus || brainDump || "");
      }
    },
    [brainDump, handleChooseFramework, handleNavigate, session?.coreFocus]
  );

  const handleCompleteTask = useCallback(async () => {
    const activeTask = tasks.find((t) => t.status === "ACTIVE");
    if (!activeTask || completing) return;
    setError("");
    setCompleting(true);
    try {
      const data = await apiFetch(
        `/tasks/${activeTask.id}/complete`,
        { method: "POST" },
        "task_complete"
      );
      setTasks(data.tasks || []);
      setAllDone(Boolean(data.allDone));
      boostThemeAffinity(activeTheme.id, 1);
      loadDashboard({ silent: true });
    } catch (err) {
      logger.error("Failed completing task", {
        step: "task_complete",
        error: err,
      });
      setError(err.message || "Could not complete step.");
    } finally {
      setCompleting(false);
    }
  }, [completing, loadDashboard, tasks]);

  const handleShrinkTask = useCallback(async () => {
    const activeTask = tasks.find((t) => t.status === "ACTIVE");
    if (!activeTask || loading) return;
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch(
        `/tasks/${activeTask.id}/shrink`,
        { method: "POST" },
        "task_shrink"
      );
      setTasks((prev) =>
        prev.map((t) => (t.id === data.task.id ? data.task : t))
      );
    } catch (err) {
      logger.error("Failed shrinking task", {
        step: "task_shrink",
        error: err,
      });
      setError(err.message || "Could not simplify step.");
    } finally {
      setLoading(false);
    }
  }, [loading, tasks]);

  const handleResolveWorry = useCallback(async (worryId) => {
    setError("");
    try {
      await apiFetch(
        `/worries/${worryId}/resolve`,
        { method: "POST" },
        "worry_resolve"
      );
      setEvidence((prev) => ({
        ...prev,
        worries: prev.worries.filter((w) => w.id !== worryId),
      }));
      setSession((prev) =>
        prev
          ? {
              ...prev,
              parkedWorries: (prev.parkedWorries || []).filter(
                (w) => w.id !== worryId
              ),
            }
          : prev
      );
    } catch (err) {
      logger.error("Failed resolving worry", {
        step: "worry_resolve",
        error: err,
      });
      setError(err.message || "Could not resolve worry.");
    }
  }, []);

  const handleSaveJourneyData = useCallback(
    async (frameworkData) => {
      if (!session?.id) return;
      try {
        const data = await apiFetch(
          `/sessions/${session.id}/journey`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ frameworkData }),
          },
          "journey_save_data"
        );
        setSession(data.session);
      } catch (err) {
        logger.error("Failed saving worksheet", {
          step: "journey_save_data",
          error: err,
        });
        setError(err.message || "Could not save worksheet.");
      }
    },
    [session?.id]
  );

  const handleSaveReflection = useCallback(
    async (reflection) => {
      if (!session?.id) return;
      try {
        const data = await apiFetch(
          `/sessions/${session.id}/journey`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reflection, journeyStage: "completed" }),
          },
          "journey_reflection"
        );
        setSession(data.session);
      } catch (err) {
        logger.error("Failed saving reflection", {
          step: "journey_reflection",
          error: err,
        });
        setError(err.message || "Could not save reflection.");
      }
    },
    [session?.id]
  );

  const handleLogFocusBlock = useCallback(
    async (blockPayload) => {
      try {
        await apiFetch(
          "/focus-blocks",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(blockPayload),
          },
          "focus_block_log"
        );
        await Promise.all([
          loadPomodoroSummary({ silent: true }),
          loadDashboard({ silent: true }),
        ]);
      } catch (err) {
        logger.error("Failed logging focus block", {
          step: "focus_block_log",
          error: err,
        });
        setError(err.message || "Could not log focus sprint.");
      }
    },
    [loadDashboard, loadPomodoroSummary]
  );

  const handleSpeakText = useCallback(
    async (text, msgId = "chat", langOverride = "") => {
      if (!text?.trim()) return;
      setError("");
      await speechPlayer.speak({
        id: msgId,
        text,
        languageCode: langOverride || globalLanguage,
        model: "bulbul:v4-flash",
        onError: (msg) => setError(msg),
      });
    },
    [globalLanguage, speechPlayer]
  );

  const handleResumeSession = useCallback(
    async (sessionId) => {
      setError("");
      setAiWarning("");
      try {
        const data = await apiFetch(`/sessions/${sessionId}`, {}, "session_resume");
        applySessionState(data.session);
        setView(data.session.selectedFramework ? "journey" : "paths");
      } catch (err) {
        logger.error("Failed resuming journey", {
          step: "session_resume",
          error: err,
        });
        setError(err.message || "Could not open journey.");
      }
    },
    [applySessionState]
  );

  // Global Voice Companion (Voice -> Text & Voice -> Voice, optional Autonomous mode)
  const voiceAssistant = useVoiceAssistant({
    speechPlayer,
    getCommandContext: () => ({
      view,
      session,
      tasks,
      evidence,
      brainDump,
      globalLanguage,
      onNavigate: handleNavigate,
      onStartCheckIn: handleStartCheckIn,
      onSetBrainDump: setBrainDump,
      onChooseFramework: handleChooseFramework,
      onSendChat: handleSendChat,
      onCompleteTask: handleCompleteTask,
      onShrinkTask: handleShrinkTask,
      onResolveWorry: handleResolveWorry,
      onLogFocusBlock: handleLogFocusBlock,
      onSelectTheme: handleSelectTheme,
    }),
  });

  return (
    <div className="container wide">
      <Navbar
        view={view}
        hasSession={Boolean(session)}
        activeFrameworkName={activeFrameworkName}
        peaceScore={peaceScore}
        globalLanguage={globalLanguage}
        onChangeLanguage={setGlobalLanguage}
        onNavigate={handleNavigate}
        voiceAssistant={voiceAssistant}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenNudge={() => setNudgeManualOpen(true)}
      />

      <QuickGuideModal open={guideOpen} onClose={handleCloseGuide} />

      <FocusNudge
        view={view}
        blocker={selectedBlocker}
        themeId={activeTheme.id}
        manualOpen={nudgeManualOpen}
        onManualClose={() => setNudgeManualOpen(false)}
      />

      <AnimeStage
        theme={activeTheme}
        lockedThemeId={lockedThemeId}
        affinity={themeAffinity}
        onSelectTheme={handleSelectTheme}
        promptLength={
          view === "chat" ? latestChatUserText.length : brainDump.length
        }
        peaceScore={peaceScore}
        wins={evidence.stats?.totalWins ?? evidence.wins.length}
        variant={view === "checkin" ? "hero" : "strip"}
      />

      <div key={view} className="page-enter">
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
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

      {view === "checkin" && (
        <CheckInPage
          greeting={
            profile.name
              ? `Hi ${profile.name} — what is stopping you right now?`
              : ageProfile.greeting
          }
          promptHint={ageProfile.promptHint}
          stats={evidence.stats}
          statsLoading={statsLoading}
          onSelectStat={handleSelectStat}
          profile={profile}
          onUpdateProfile={setProfile}
          selectedBlocker={selectedBlocker}
          onSelectBlocker={setSelectedBlocker}
          brainDump={brainDump}
          onBrainDumpChange={setBrainDump}
          energyLevel={energyLevel}
          onEnergyChange={setEnergyLevel}
          availableMinutes={availableMinutes}
          onMinutesChange={setAvailableMinutes}
          loading={loading}
          scopeHint={scopeHint}
          onClearScopeHint={() => setScopeHint(null)}
          onSubmit={handleStartCheckIn}
          onSpeakText={handleSpeakText}
          speakingId={speechPlayer.playingId}
          loadingSpeechId={speechPlayer.loadingId}
          onOpenChat={() => handleNavigate("chat")}
          onBrowsePaths={() => {
            setError("");
            setView("paths");
          }}
          onOpenNudges={() => setNudgeManualOpen(true)}
        />
      )}

      {view === "insight" && session && (
        <InsightScreen
          session={session}
          grounding={grounding}
          profileName={profile.name}
          onBreathRound={handleBreathRound}
          onContinueToPaths={() => setView("paths")}
          onBack={() => setView("checkin")}
        />
      )}

      {view === "notes" && (
        <NotesVoiceStudio
          globalLanguage={globalLanguage}
          onChangeGlobalLanguage={setGlobalLanguage}
          speechPlayer={speechPlayer}
          onUseNoteAsCheckIn={(text) => {
            speechPlayer.stop();
            setBrainDump(text);
            setView("checkin");
          }}
        />
      )}

      {view === "chat" && (
        <PeaceCoachChat
          profile={profile}
          onUpdateProfile={setProfile}
          messages={chatMessages}
          loading={chatLoading}
          peaceScore={peaceScore}
          peaceLabel={peaceLabel}
          speakingId={speechPlayer.speakingId}
          loadingSpeechId={speechPlayer.loadingId}
          onSendMessage={handleSendChat}
          onClearChat={resetChatMessages}
          onQuickAction={handleChatQuickAction}
          onSpeakText={handleSpeakText}
          onBreathRound={handleBreathRound}
        />
      )}

      {view === "paths" && (
        <FrameworkPickerPage
          session={session}
          loading={loading}
          loadingFrameworkId={loadingFrameworkId}
          onChooseFramework={handleChooseFramework}
          onBackToCheckIn={() => setView("checkin")}
        />
      )}

      {view === "journey" && session && (
        <JourneyWorkspace
          session={session}
          grounding={grounding}
          tasks={tasks}
          allDone={allDone}
          aiWarning={aiWarning}
          loading={loading}
          completing={completing}
          onCompleteTask={handleCompleteTask}
          onShrinkTask={handleShrinkTask}
          onResolveWorry={handleResolveWorry}
          onSaveJourneyData={handleSaveJourneyData}
          onSaveReflection={handleSaveReflection}
          onLogFocusBlock={handleLogFocusBlock}
          onBreathRound={handleBreathRound}
          onSwitchPath={() => setView("paths")}
          onNewCheckIn={() => {
            setSession(null);
            setBrainDump("");
            setAiWarning("");
            setView("checkin");
          }}
        />
      )}

      {view === "pomodoro" && (
        <PomodoroStudioPage
          summary={pomoSummary}
          onCompleteBlock={handleLogFocusBlock}
        />
      )}

      {view === "dashboard" && (
        <EvidenceDashboard
          evidence={evidence}
          statsLoading={statsLoading}
          lastSynced={lastSynced}
          focusSection={focusSection}
          onClearFocusSection={() => setFocusSection(null)}
          onRefreshStats={handleRefreshStats}
          onSelectStat={handleSelectStat}
          onResolveWorry={handleResolveWorry}
          onResumeSession={handleResumeSession}
        />
      )}
      </div>
    </div>
  );
}
