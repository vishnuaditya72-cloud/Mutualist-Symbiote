import { FRAMEWORKS } from "../data/frameworks.js";
import { ANIME_THEMES } from "../data/animeThemes.js";
import { apiFetch } from "../api.js";

/**
 * Natural voice command router that reuses the app's exact existing APIs and
 * React state handlers so storing and retrieving data works identically to
 * clicking through the UI.
 */

function stripCommandPrefix(text, patterns) {
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function findMatchingFramework(lowered) {
  // Check exact/substring match against all 25 frameworks (longest name first)
  const sorted = [...FRAMEWORKS].sort((a, b) => b.name.length - a.name.length);
  for (const fw of sorted) {
    const fwName = fw.name.toLowerCase();
    if (lowered.includes(fwName)) return fw;
    if (fw.id === "two_minute_rule" && /\b(2|two)[ -]?minute\b/.test(lowered)) return fw;
    if (fw.id === "five_second_launch" && /\b(5|five)[ -]?second\b/.test(lowered)) return fw;
    if (fw.id === "one_three_five" && /\b1[- ]?3[- ]?5\b/.test(lowered)) return fw;
    if (fw.id === "grounding_54321" && /\b5[- ]?4[- ]?3[- ]?2[- ]?1\b/.test(lowered)) return fw;
    if (fw.id === "ivy_lee" && lowered.includes("ivy lee")) return fw;
    if (fw.id === "eisenhower" && lowered.includes("eisenhower")) return fw;
    if (fw.id === "eat_the_frog" && lowered.includes("frog")) return fw;
    if (fw.id === "pomodoro" && lowered.includes("pomodoro")) return fw;
    if (fw.id === "flowtime" && lowered.includes("flowtime")) return fw;
    if (fw.id === "time_blocking" && lowered.includes("time block")) return fw;
    if (fw.id === "ugly_first_draft" && lowered.includes("ugly draft")) return fw;
    if (fw.id === "mind_sweep" && lowered.includes("mind sweep")) return fw;
    if (fw.id === "worry_time" && lowered.includes("worry time")) return fw;
  }
  return null;
}

export async function executeVoiceCommand({
  transcript,
  detectedLanguage = "en-IN",
  replyLanguage = "match",
  ctx,
}) {
  const clean = String(transcript || "").trim();
  const lowered = clean.toLowerCase();
  const effectiveLang =
    replyLanguage && replyLanguage !== "match"
      ? replyLanguage
      : detectedLanguage && detectedLanguage !== "unknown" && detectedLanguage !== "auto"
        ? detectedLanguage
        : ctx.globalLanguage || "en-IN";

  if (!clean) {
    return {
      reply: "I didn't catch that. Please try saying it once more.",
      action: "empty",
      languageCode: effectiveLang,
    };
  }

  // 1. Mood / theme switching (octopus palette)
  const moodMatch = lowered.match(
    /\b(?:change|switch|set)\s+(?:the\s+)?(?:mood|theme|color|colour)\s+(?:to\s+)?([a-z]+)\b/
  );
  if (moodMatch) {
    const requested = moodMatch[1];
    if (requested === "auto" || requested === "automatic") {
      ctx.onSelectTheme("auto");
      return {
        reply: "Switched screen colors back to auto mode so they adapt to your mind.",
        action: "theme_auto",
        languageCode: effectiveLang,
      };
    }
    const found = ANIME_THEMES.find(
      (t) =>
        t.id === requested ||
        t.shortName.toLowerCase() === requested ||
        t.name.toLowerCase().includes(requested)
    );
    if (found) {
      ctx.onSelectTheme(found.id);
      return {
        reply: `Shifted your screen to ${found.name}. ${found.moodLabel}.`,
        action: `theme_${found.id}`,
        languageCode: effectiveLang,
      };
    }
  }

  // 2. Store a note in MySQL (POST /api/notes)
  const noteContent = stripCommandPrefix(clean, [
    /^(?:please\s+)?(?:save|create|add|write|record|take)\s+(?:a\s+)?note(?:\s+(?:saying|that|about|:))?\s+(.+)$/i,
    /^(?:please\s+)?remember\s+(?:that\s+)?(.+)$/i,
  ]);
  if (noteContent) {
    const title = noteContent.split(/[.!?]/)[0].trim().slice(0, 60) || "Voice Note";
    const data = await apiFetch(
      "/notes",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content: noteContent,
          languageCode: effectiveLang,
          tags: "voice",
        }),
      },
      "voice_save_note"
    );
    await ctx.onNavigate("notes");
    return {
      reply: `Saved your note "${data.note?.title || title}".`,
      action: "note_saved",
      languageCode: effectiveLang,
    };
  }

  // 3. Retrieve & read stored notes (GET /api/notes)
  if (
    /\b(read|show|list|get|tell me|what are)\b.*\bnotes?\b/.test(lowered) ||
    /^(?:my\s+)?notes?$/.test(lowered)
  ) {
    const data = await apiFetch("/notes", {}, "voice_list_notes");
    const notes = data.notes || [];
    await ctx.onNavigate("notes");
    if (!notes.length) {
      return {
        reply: "You have no saved notes yet. Say 'save note' followed by what you want to keep.",
        action: "notes_empty",
        languageCode: effectiveLang,
      };
    }
    const top = notes.slice(0, 3);
    const summary = top
      .map((n, i) => `${i + 1}: ${n.title}`)
      .join(". ");
    return {
      reply: `You have ${notes.length} note${notes.length === 1 ? "" : "s"}. Latest: ${summary}.`,
      action: "notes_read",
      languageCode: effectiveLang,
    };
  }

  // 4. Retrieve live progress, wins, streak, focus time (GET /api/evidence)
  if (
    /\b(progress|stats|wins?|streak|dashboard|how am i doing|my summary|focus time)\b/.test(
      lowered
    )
  ) {
    const data = await apiFetch("/evidence", {}, "voice_get_evidence");
    const stats = data.stats || {};
    await ctx.onNavigate("dashboard");
    return {
      reply: `You have ${stats.totalWins ?? 0} logged wins, ${
        stats.completedJourneys ?? 0
      } completed journeys, ${stats.totalFocusMinutes ?? 0} focus minutes, and a ${
        stats.streakDays ?? 0
      } day streak.`,
      action: "progress_read",
      languageCode: effectiveLang,
    };
  }

  // 5. Retrieve parked worries
  if (/\b(read|show|list|what are|my)\b.*\bworr(y|ies)\b/.test(lowered)) {
    const data = await apiFetch("/evidence", {}, "voice_get_worries");
    const worries = data.worries || [];
    await ctx.onNavigate("dashboard");
    if (!worries.length) {
      return {
        reply: "Your worry list is clear right now.",
        action: "worries_empty",
        languageCode: effectiveLang,
      };
    }
    const first = worries
      .slice(0, 3)
      .map((w) => w.thought)
      .join(". ");
    return {
      reply: `You have ${worries.length} parked ${
        worries.length === 1 ? "worry" : "worries"
      }. ${first}.`,
      action: "worries_read",
      languageCode: effectiveLang,
    };
  }

  // 6. Retrieve recent sessions / journeys (GET /api/sessions)
  if (/\b(recent|past|last|previous|my)\b.*\b(sessions?|journeys?|history)\b/.test(lowered)) {
    const data = await apiFetch("/sessions", {}, "voice_list_sessions");
    const sessions = data.sessions || [];
    await ctx.onNavigate("dashboard");
    if (!sessions.length) {
      return {
        reply: "No saved journeys yet. Say 'start check-in' to begin your first one.",
        action: "sessions_empty",
        languageCode: effectiveLang,
      };
    }
    const top = sessions.slice(0, 3);
    const summary = top
      .map((s, i) => `${i + 1}: ${s.coreFocus || s.selectedBlocker}`)
      .join(". ");
    return {
      reply: `Here are your latest ${top.length} journeys. ${summary}.`,
      action: "sessions_read",
      languageCode: effectiveLang,
    };
  }

  // 7. Complete active journey step
  if (
    /\b(complete|finish|done with|mark)\b.*\b(step|task|it)\b/.test(lowered) ||
    /^(done|completed|next step|step done)$/.test(lowered)
  ) {
    const activeTask = (ctx.tasks || []).find((t) => t.status === "ACTIVE");
    if (!activeTask) {
      return {
        reply: "There's no active step right now. Start a path first to track steps.",
        action: "no_active_task",
        languageCode: effectiveLang,
      };
    }
    await ctx.onCompleteTask();
    return {
      reply: `Nice work. Completed "${activeTask.title}".`,
      action: "task_completed",
      languageCode: effectiveLang,
    };
  }

  // 8. Shrink active journey step ("make it smaller" / "I'm stuck")
  if (/\b(shrink|smaller|simpler|easier|i am stuck|i'm stuck|too hard)\b/.test(lowered)) {
    const activeTask = (ctx.tasks || []).find((t) => t.status === "ACTIVE");
    if (!activeTask) {
      return {
        reply: "Start a journey first, and I can shrink any step whenever you feel stuck.",
        action: "no_active_task",
        languageCode: effectiveLang,
      };
    }
    await ctx.onShrinkTask();
    return {
      reply: `Made "${activeTask.title}" smaller and gentler for you.`,
      action: "task_shrunk",
      languageCode: effectiveLang,
    };
  }

  // 9. Read active step
  if (/\b(what is|read|tell me)\b.*\b(my |current |active |next )?(step|task)\b/.test(lowered)) {
    const activeTask = (ctx.tasks || []).find((t) => t.status === "ACTIVE");
    if (!activeTask) {
      return {
        reply: "You don't have an active step right now.",
        action: "no_active_task",
        languageCode: effectiveLang,
      };
    }
    await ctx.onNavigate("journey");
    return {
      reply: `Your current step is ${activeTask.title}. ${activeTask.physicalAction}`,
      action: "step_read",
      languageCode: effectiveLang,
    };
  }

  // 10. Resolve first parked worry
  if (/\b(resolve|clear|dismiss)\b.*\bworry\b/.test(lowered)) {
    const worry =
      ctx.session?.parkedWorries?.[0] || ctx.evidence?.worries?.[0] || null;
    if (!worry) {
      return {
        reply: "You have no open worries to resolve.",
        action: "no_worry",
        languageCode: effectiveLang,
      };
    }
    await ctx.onResolveWorry(worry.id);
    return {
      reply: `Resolved your parked worry: ${worry.thought}.`,
      action: "worry_resolved",
      languageCode: effectiveLang,
    };
  }

  // 11. Log a completed focus sprint (POST /api/focus-blocks)
  const sprintMatch = lowered.match(
    /\b(?:log|record|save)\s+(?:a\s+)?(?:(\d{1,3})\s*(?:min|minute|minutes)?\s*)?(?:focus|sprint|pomodoro)\b/
  );
  if (sprintMatch) {
    const mins = Math.max(1, Math.min(180, Number(sprintMatch[1]) || 25));
    await ctx.onLogFocusBlock({
      framework: ctx.session?.selectedFramework || "pomodoro",
      label: ctx.session?.coreFocus || "Voice-logged Focus Sprint",
      mode: "focus",
      durationMinutes: mins,
      completed: true,
    });
    return {
      reply: `Logged a ${mins} minute focus sprint to your progress.`,
      action: "sprint_logged",
      languageCode: effectiveLang,
    };
  }

  // 12. Start a check-in with spoken text (POST /api/coach/start)
  const checkInText = stripCommandPrefix(clean, [
    /^(?:please\s+)?(?:start|begin|open|do)\s+(?:a\s+)?check[\s-]?in(?:\s+(?:saying|with|for|:))?\s+(.+)$/i,
    /^(?:please\s+)?understand\s+(?:my\s+)?problem(?:\s*[:,]?\s*)(.+)$/i,
    /^(?:please\s+)?help\s+me\s+(?:start|with|stop\s+procrastinating\s+on)\s+(.+)$/i,
  ]);
  if (checkInText) {
    ctx.onSetBrainDump(checkInText);
    await ctx.onStartCheckIn(null, {
      textOverride: checkInText,
      inputLanguage: detectedLanguage || "auto",
      replyLanguage,
    });
    return {
      reply: "I've analyzed your check-in and opened your calm insight screen.",
      action: "checkin_started",
      languageCode: effectiveLang,
    };
  }

  // 13. Start a specific framework/strategy directly
  if (/\b(start|open|begin|launch|use|try)\b/.test(lowered)) {
    const fw = findMatchingFramework(lowered);
    if (fw) {
      await ctx.onChooseFramework(fw.id, ctx.session?.coreFocus || ctx.brainDump || "");
      return {
        reply: `Opened ${fw.name}. ${fw.tagline}`,
        action: `framework_${fw.id}`,
        languageCode: effectiveLang,
      };
    }
  }

  // 14. Pure navigation commands
  if (/\b(go|open|show|take me to|browse)\b/.test(lowered) || /^(home|paths|notes|chat|pomodoro|dashboard|journey|start)$/.test(lowered)) {
    if (/\b(paths?|browse|explore|frameworks?|strategies?)\b/.test(lowered)) {
      await ctx.onNavigate("paths");
      return {
        reply: "Opened all 25 paths for you to explore.",
        action: "nav_paths",
        languageCode: effectiveLang,
      };
    }
    if (/\b(pomodoro|timer|focus studio)\b/.test(lowered)) {
      await ctx.onNavigate("pomodoro");
      return {
        reply: "Opened the Pomodoro studio.",
        action: "nav_pomodoro",
        languageCode: effectiveLang,
      };
    }
    if (/\b(notes?|voice studio)\b/.test(lowered)) {
      await ctx.onNavigate("notes");
      return {
        reply: "Opened your Notes and Voice studio.",
        action: "nav_notes",
        languageCode: effectiveLang,
      };
    }
    if (/\b(chat|peace coach|coach)\b/.test(lowered)) {
      await ctx.onNavigate("chat");
      return {
        reply: "Opened Peace Coach chat. I'm listening.",
        action: "nav_chat",
        languageCode: effectiveLang,
      };
    }
    if (/\b(home|start|check[\s-]?in)\b/.test(lowered)) {
      await ctx.onNavigate("checkin");
      return {
        reply: "You're back on the quiet check-in screen.",
        action: "nav_checkin",
        languageCode: effectiveLang,
      };
    }
    if (/\b(journey|workspace)\b/.test(lowered) && ctx.session) {
      await ctx.onNavigate("journey");
      return {
        reply: "Returned to your active journey.",
        action: "nav_journey",
        languageCode: effectiveLang,
      };
    }
  }

  // 15. Natural conversational fallback → Peace Coach AI (stores chat & replies in user's language)
  const replyText = await ctx.onSendChat(clean, {
    inputLanguage: detectedLanguage || "auto",
    replyLanguage,
  });
  return {
    reply: replyText || "I heard you. Let's take one gentle step at a time.",
    action: "chat_reply",
    languageCode: effectiveLang,
  };
}
