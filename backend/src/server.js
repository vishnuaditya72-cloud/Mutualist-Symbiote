import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { prisma } from "./db.js";
import {
  actionCoachGraph,
  simplifyStuckTask,
  generateJourneySteps,
  chatWithPeaceCoach,
} from "./agent/graph.js";
import {
  FRAMEWORK_MAP,
  buildFallbackSteps,
  getFallbackRecommendations,
} from "./frameworks.js";
import { createLogger, traceStep } from "./logger.js";
import { createVoiceAndNotesRouter } from "./voiceRoutes.js";
import { checkInputRelevance, SCOPE_EXAMPLES } from "./scopeGuard.js";

const serverLog = createLogger("server");
const app = express();

if (process.env.TRUST_PROXY) {
  app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : process.env.TRUST_PROXY);
}

app.use(cors());

// Skip the 128kb JSON parser for large audio base64 uploads so voiceRoutes' 15mb parser runs cleanly
const defaultJsonParser = express.json({ limit: "128kb" });
const LARGE_BODY_PATHS = new Set(["/api/voice/stt", "/api/voice/speech-to-speech"]);

// 1. Request ID & HTTP access/error tracing middleware (runs before body parsers so 400/413 carry requestId)
app.use((req, res, next) => {
  const incomingId = req.get("X-Request-Id");
  const requestId =
    typeof incomingId === "string" && incomingId.trim().length <= 128
      ? incomingId.trim()
      : crypto.randomUUID();
  const start = Date.now();

  req.requestId = requestId;
  req.log = serverLog.child({ scope: "api", requestId });
  res.setHeader("X-Request-Id", requestId);

  req.log.info("HTTP request started", {
    step: "http_request",
    method: req.method,
    path: req.originalUrl,
    ip: req.ip,
  });

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const meta = {
      step: "http_response",
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip,
    };
    if (res.statusCode >= 500) {
      req.log.error("HTTP request failed (5xx)", meta);
    } else if (res.statusCode >= 400) {
      req.log.warn("HTTP request rejected (4xx)", meta);
    } else {
      req.log.info("HTTP request completed", meta);
    }
  });

  next();
});

app.use((req, res, next) => {
  if (LARGE_BODY_PATHS.has(req.path)) return next();
  return defaultJsonParser(req, res, next);
});

// 2. Express Rate Limiting
function createRateLimitHandler(limiterName) {
  return (req, res, _next, options) => {
    const retryAfterSeconds = Math.ceil((options.windowMs || 60_000) / 1000);
    req.log.warn("Rate limit exceeded", {
      step: "rate_limit",
      limiter: limiterName,
      ip: req.ip,
      method: req.method,
      path: req.originalUrl,
      limit: options.limit,
    });
    res.status(options.statusCode).json({
      error: options.message,
      requestId: req.requestId,
      retryAfterSeconds,
    });
  };
}

const apiWindowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const apiMax = Number(process.env.RATE_LIMIT_MAX) || 150;
const aiMax = Number(process.env.AI_RATE_LIMIT_MAX) || 30;
const voiceMax = Number(process.env.VOICE_RATE_LIMIT_MAX) || 60;
const logMax = Number(process.env.CLIENT_LOG_RATE_LIMIT_MAX) || 60;

const apiLimiter = rateLimit({
  windowMs: apiWindowMs,
  limit: apiMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many requests. Please slow down and try again shortly.",
  handler: createRateLimitHandler("api_global"),
  skip: (req) => req.path === "/health",
});

const aiLimiter = rateLimit({
  windowMs: apiWindowMs,
  limit: aiMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many coaching requests. Please wait a few minutes before trying again.",
  handler: createRateLimitHandler("ai_coaching"),
});

const voiceLimiter = rateLimit({
  windowMs: apiWindowMs,
  limit: voiceMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many voice/translation requests. Please wait a few minutes.",
  handler: createRateLimitHandler("voice_api"),
});

const clientLogLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: logMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many client log reports.",
  handler: createRateLimitHandler("client_logs"),
});

app.use("/api", apiLimiter);
app.use("/api", createVoiceAndNotesRouter({ voiceLimiter }));

function parsePositiveInt(raw) {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function isAiAuthError(err) {
  return (
    err?.status === 401 ||
    err?.status === 403 ||
    err?.code === "invalid_api_key_error"
  );
}

function computeStreakDays(dates) {
  if (!dates.length) return 0;
  const dayKeys = new Set(
    dates.map((d) => new Date(d).toISOString().slice(0, 10))
  );
  let streak = 0;
  const cursor = new Date();
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (dayKeys.has(key)) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else if (streak === 0) {
      // Allow streak to still count if user logged yesterday but not yet today
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      if (dayKeys.has(cursor.toISOString().slice(0, 10))) {
        streak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return streak;
}

// 3. Health Check
app.get("/api/health", async (req, res) => {
  try {
    await traceStep(req.log, "db_health_ping", () => prisma.$queryRaw`SELECT 1`);
    res.json({
      status: "ok",
      pid: process.pid,
      uptimeSeconds: Math.round(process.uptime()),
      db: "connected",
      requestId: req.requestId,
    });
  } catch {
    res.status(503).json({
      status: "degraded",
      pid: process.pid,
      db: "disconnected",
      error: "Database is unreachable. Check DATABASE_URL and ensure MySQL is running.",
      requestId: req.requestId,
    });
  }
});

// 4. Client Error & Trace Ingestion Endpoint
app.post("/api/logs/client", clientLogLimiter, (req, res) => {
  const { level, message, step, meta } = req.body || {};
  const clientLog = req.log.child({ scope: "frontend" });
  const safeMessage =
    typeof message === "string" ? message.slice(0, 500) : "Client log event";
  const safeStep = typeof step === "string" ? step.slice(0, 80) : "client_event";
  const payload = {
    step: safeStep,
    clientMeta: meta && typeof meta === "object" ? meta : undefined,
  };

  if (level === "error") {
    clientLog.error(safeMessage, payload);
  } else if (level === "warn") {
    clientLog.warn(safeMessage, payload);
  } else {
    clientLog.info(safeMessage, payload);
  }

  res.status(204).end();
});

// 5. Start Coaching Session (Brain Dump -> LangGraph -> MySQL)
app.post("/api/coach/start", aiLimiter, async (req, res) => {
  try {
    const {
      selectedBlocker,
      brainDump,
      energyLevel = "medium",
      availableMinutes = 25,
      inputLanguage = "auto",
      replyLanguage = "match",
    } = req.body || {};
    if (typeof brainDump !== "string" || !brainDump.trim()) {
      return res.status(400).json({
        error: "Please write what is on your mind.",
        requestId: req.requestId,
      });
    }

    const relevance = checkInputRelevance(brainDump, { mode: "checkin" });
    if (!relevance.ok) {
      req.log.info("Check-in blocked by local scope guard (0 tokens used)", {
        step: "scope_guard_checkin",
        reason: relevance.reason,
      });
      return res.status(422).json({
        error: relevance.message,
        outOfScope: true,
        examples: relevance.examples,
        requestId: req.requestId,
      });
    }

    const safeEnergy = ["low", "medium", "high"].includes(energyLevel)
      ? energyLevel
      : "medium";
    const safeMinutes = Math.min(Math.max(Number(availableMinutes) || 25, 5), 120);

    const recentWins = await traceStep(req.log, "db_fetch_recent_wins", () =>
      prisma.evidenceLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
      })
    );

    const result = await traceStep(
      req.log,
      "langgraph_invoke",
      () =>
        actionCoachGraph.invoke({
          requestId: req.requestId,
          selectedBlocker: selectedBlocker || "I can't start",
          brainDump,
          energyLevel: safeEnergy,
          availableMinutes: safeMinutes,
          inputLanguage: typeof inputLanguage === "string" ? inputLanguage : "auto",
          replyLanguage: typeof replyLanguage === "string" ? replyLanguage : "match",
          pastWins: recentWins.map((w) => w.actionTaken),
        }),
      { blocker: selectedBlocker || "I can't start", inputLanguage, replyLanguage }
    );

    if (!result.safetyTriggered && result.isRelevant === false) {
      return res.status(422).json({
        error: result.redirectMessage,
        outOfScope: true,
        examples: SCOPE_EXAMPLES,
        requestId: req.requestId,
      });
    }

    const session = await traceStep(req.log, "db_create_session", () =>
      prisma.session.create({
        data: {
          selectedBlocker: selectedBlocker || "I can't start",
          brainDump,
          detectedState: result.detectedState,
          safetyTriggered: result.safetyTriggered,
          emotionalReset: result.emotionalReset,
          groundingExercise: result.groundingExercise,
          coreFocus: result.coreFocus,
          energyLevel: safeEnergy,
          availableMinutes: safeMinutes,
          recommendedFrameworks: result.recommendedFrameworks,
          journeyStage: result.safetyTriggered ? "completed" : "choose",
          parkedWorries: {
            create: result.parkingLot.map((thought) => ({ thought })),
          },
          tasks: {
            create: result.microTasks.map((t, idx) => ({
              stepOrder: t.stepOrder || idx + 1,
              title: t.title,
              physicalAction: t.physicalAction,
              durationMinutes: t.durationMinutes || 5,
              status: idx === 0 ? "ACTIVE" : "LOCKED",
            })),
          },
        },
        include: {
          tasks: { orderBy: { stepOrder: "asc" } },
          parkedWorries: true,
        },
      })
    );

    res.json({
      session: {
        ...session,
        evergreenTruth: result.evergreenTruth || "",
        languageCode: result.languageCode || "en-IN",
      },
      groundingExercise: result.groundingExercise,
      evergreenTruth: result.evergreenTruth || "",
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Coach session start failed", { step: "coach_start", err });
    const authErr = isAiAuthError(err);
    res.status(authErr ? 502 : 500).json({
      error: authErr
        ? "Sarvam API key was rejected (403). Update SARVAM_API_KEY in backend/.env and restart, or pick one of the 15 Productivity Paths directly."
        : "Failed to process session. Check API keys, DB connection, and server logs.",
      requestId: req.requestId,
    });
  }
});

function buildAdaptiveChatFallback(message, profile = {}) {
  const text = String(message || "").toLowerCase();
  const who = profile.name ? `${profile.name}, ` : "";
  const isGentle = profile.pace === "gentle" || profile.ageGroup === "student" || profile.ageGroup === "seasoned";

  if (/phone|scroll|distract|focus|youtube|social/.test(text)) {
    return {
      reply: `${who}distraction usually shows up when a task feels slightly tense or unclear. Place your phone out of reach for just one calm ${isGentle ? "15-minute" : "25-minute"} sprint and focus only on one small slice.`,
      suggestedActions: [
        { label: "Open Pomodoro Studio", type: "view", target: "pomodoro" },
        { label: "Start 2-Minute Rule", type: "framework", target: "two_minute_rule" },
      ],
    };
  }
  if (/overwhelm|too much|many|stuck|confus|mess/.test(text)) {
    return {
      reply: `${who}when everything competes for attention, calm returns the moment you shrink the field to ONE choice. Let's unload the clutter and sort what actually matters today.`,
      suggestedActions: [
        { label: "Open Eisenhower Matrix", type: "framework", target: "eisenhower" },
        { label: "Try Mind Sweep", type: "framework", target: "mind_sweep" },
      ],
    };
  }
  if (/perfect|scared|fail|afraid|good enough|judge|imposter/.test(text)) {
    return {
      reply: `${who}perfectionism is just fear wearing a neat suit. Give yourself permission to create an intentionally messy v0.1 — progress always feels more peaceful than stalling.`,
      suggestedActions: [
        { label: "Start Ugly First Draft", type: "framework", target: "ugly_first_draft" },
        { label: "Try WOOP Journey", type: "framework", target: "woop" },
      ],
    };
  }
  if (/tired|exhaust|sleepy|burnout|low energy|drain/.test(text)) {
    return {
      reply: `${who}you don't need to push hard on a low battery. Match one gentle, easy win to your real energy right now and protect your peace.`,
      suggestedActions: [
        { label: "Try Energy Batching", type: "framework", target: "energy_batching" },
        { label: "Take 2-Minute Step", type: "framework", target: "two_minute_rule" },
      ],
    };
  }

  return {
    reply: `${who}take one slow 4-4-6 breath first. Starting doesn't require finishing everything — pick the smallest calm physical step that feels doable right now.`,
    suggestedActions: [
      { label: "Browse All 15 Paths", type: "view", target: "paths" },
      { label: "Start 5-Second Launch", type: "framework", target: "five_second_launch" },
    ],
  };
}

// 5b. Adaptive Peace & Focus Coach Chat (all age groups + built-in calm fallback)
app.post("/api/coach/chat", aiLimiter, async (req, res) => {
  try {
    const {
      message,
      history = [],
      profile = {},
      activeFocus = "",
      inputLanguage = "auto",
      replyLanguage = "match",
    } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please type a message first.",
        requestId: req.requestId,
      });
    }

    const relevance = checkInputRelevance(message, { mode: "chat" });
    if (!relevance.ok) {
      req.log.info("Peace Chat redirected by local scope guard (0 tokens used)", {
        step: "scope_guard_chat",
        reason: relevance.reason,
      });
      return res.json({
        reply: relevance.message,
        suggestedActions: [
          { label: "Start 2-Minute Rule", type: "framework", target: "two_minute_rule" },
          { label: "Browse All 15 Paths", type: "view", target: "paths" },
        ],
        outOfScope: true,
        adaptiveFallback: true,
        requestId: req.requestId,
      });
    }

    let pastWins = [];
    try {
      const wins = await prisma.evidenceLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 4,
      });
      pastWins = wins.map((w) => w.actionTaken);
    } catch {
      // Non-fatal if DB read fails during chat
    }

    try {
      const result = await chatWithPeaceCoach({
        message: message.trim().slice(0, 1200),
        history,
        profile,
        activeFocus,
        pastWins,
        inputLanguage,
        replyLanguage,
        requestId: req.requestId,
      });
      return res.json({
        ...result,
        adaptiveFallback: false,
        requestId: req.requestId,
      });
    } catch (aiErr) {
      req.log.warn("Coach chat falling back to adaptive built-in guide", {
        step: "coach_chat_fallback",
        err: aiErr,
      });
      const fallback = buildAdaptiveChatFallback(message, profile);
      return res.json({
        ...fallback,
        adaptiveFallback: true,
        requestId: req.requestId,
      });
    }
  } catch (err) {
    req.log.error("Coach chat failed", { step: "coach_chat", err });
    res.status(500).json({
      error: "Could not reply right now.",
      requestId: req.requestId,
    });
  }
});

// 6. Start a Direct Guided Journey from ANY of the 15 Productivity Ideas (works even without AI!)
app.post("/api/sessions/direct", async (req, res) => {
  try {
    const {
      frameworkId,
      coreFocus,
      selectedBlocker = "I want to be more productive",
      energyLevel = "medium",
      availableMinutes,
    } = req.body || {};

    if (!frameworkId || !FRAMEWORK_MAP.has(frameworkId)) {
      return res.status(400).json({
        error: "Invalid productivity framework selected.",
        requestId: req.requestId,
      });
    }

    const fw = FRAMEWORK_MAP.get(frameworkId);
    const focus =
      typeof coreFocus === "string" && coreFocus.trim()
        ? coreFocus.trim().slice(0, 240)
        : `Complete one focused ${fw.name} session`;
    const safeEnergy = ["low", "medium", "high"].includes(energyLevel)
      ? energyLevel
      : "medium";
    const safeMinutes = Math.min(
      Math.max(Number(availableMinutes) || fw.defaultMinutes, 2),
      120
    );

    const steps = buildFallbackSteps(frameworkId, focus, safeEnergy);
    const session = await traceStep(req.log, "db_create_direct_session", () =>
      prisma.session.create({
        data: {
          selectedBlocker,
          brainDump: focus,
          detectedState: fw.bestFor[0] || "overwhelm",
          safetyTriggered: false,
          emotionalReset: `You chose the ${fw.name} path. ${fw.tagline} Focus only on the single active step in front of you.`,
          groundingExercise:
            "Exhale slowly for 6 seconds, unclench your jaw, and place your hands on the tool you need for Step 1.",
          coreFocus: focus,
          energyLevel: safeEnergy,
          availableMinutes: safeMinutes,
          selectedFramework: frameworkId,
          recommendedFrameworks: getFallbackRecommendations(
            fw.bestFor[0] || "overwhelm",
            safeEnergy,
            safeMinutes
          ),
          journeyStage: "active",
          tasks: {
            create: steps.map((t, idx) => ({
              stepOrder: t.stepOrder || idx + 1,
              title: t.title,
              physicalAction: t.physicalAction,
              durationMinutes: t.durationMinutes || 5,
              status: idx === 0 ? "ACTIVE" : "LOCKED",
            })),
          },
        },
        include: {
          tasks: { orderBy: { stepOrder: "asc" } },
          parkedWorries: true,
        },
      })
    );

    res.status(201).json({
      session,
      groundingExercise: session.groundingExercise,
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Direct journey creation failed", {
      step: "session_direct",
      err,
    });
    res.status(500).json({
      error: "Could not start journey.",
      requestId: req.requestId,
    });
  }
});

// 7. Choose one of the 15 Productivity Frameworks for an existing Session
app.post("/api/sessions/:id/choose-framework", async (req, res) => {
  try {
    const sessionId = parsePositiveInt(req.params.id);
    const { frameworkId, tailorWithAI = true } = req.body || {};

    if (!sessionId) {
      return res.status(400).json({
        error: "Invalid session ID.",
        requestId: req.requestId,
      });
    }
    if (!frameworkId || !FRAMEWORK_MAP.has(frameworkId)) {
      return res.status(400).json({
        error: "Unknown productivity framework.",
        requestId: req.requestId,
      });
    }

    const existing = await traceStep(
      req.log,
      "db_find_session_for_framework",
      () => prisma.session.findUnique({ where: { id: sessionId } }),
      { sessionId }
    );
    if (!existing) {
      return res.status(404).json({
        error: "Session not found.",
        requestId: req.requestId,
      });
    }

    let steps;
    let aiFallback = false;
    let aiWarning = null;

    if (tailorWithAI) {
      try {
        steps = await generateJourneySteps({
          frameworkId,
          coreFocus: existing.coreFocus,
          detectedState: existing.detectedState,
          energyLevel: existing.energyLevel,
          availableMinutes: existing.availableMinutes,
          requestId: req.requestId,
        });
      } catch (err) {
        aiFallback = true;
        aiWarning = isAiAuthError(err)
          ? "Sarvam API key was rejected (403); using built-in framework steps instead."
          : "AI tailoring unavailable right now; using built-in framework steps instead.";
        req.log.warn("Falling back to built-in framework steps", {
          step: "choose_framework_fallback",
          frameworkId,
          err,
        });
        steps = buildFallbackSteps(
          frameworkId,
          existing.coreFocus,
          existing.energyLevel
        );
      }
    } else {
      steps = buildFallbackSteps(
        frameworkId,
        existing.coreFocus,
        existing.energyLevel
      );
    }

    const updated = await traceStep(
      req.log,
      "db_update_session_framework",
      () =>
        prisma.$transaction(async (tx) => {
          await tx.microTask.deleteMany({ where: { sessionId } });
          return tx.session.update({
            where: { id: sessionId },
            data: {
              selectedFramework: frameworkId,
              journeyStage: "active",
              tasks: {
                create: steps.map((t, idx) => ({
                  stepOrder: t.stepOrder || idx + 1,
                  title: String(t.title || `Step ${idx + 1}`).slice(0, 180),
                  physicalAction: String(t.physicalAction || `Spend 2 minutes on ${existing.coreFocus}`).slice(0, 2000),
                  durationMinutes: t.durationMinutes || 5,
                  status: idx === 0 ? "ACTIVE" : "LOCKED",
                })),
              },
            },
            include: {
              tasks: { orderBy: { stepOrder: "asc" } },
              parkedWorries: true,
            },
          });
        }),
      { sessionId, frameworkId }
    );

    res.json({
      session: updated,
      aiFallback,
      aiWarning,
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Choosing framework failed", {
      step: "choose_framework",
      err,
    });
    res.status(500).json({
      error: "Could not apply productivity framework.",
      requestId: req.requestId,
    });
  }
});

// 8. Save Interactive Tool State & Reflection on a Journey
app.patch("/api/sessions/:id/journey", async (req, res) => {
  try {
    const sessionId = parsePositiveInt(req.params.id);
    if (!sessionId) {
      return res.status(400).json({
        error: "Invalid session ID.",
        requestId: req.requestId,
      });
    }

    const { frameworkData, journeyStage, reflection } = req.body || {};
    const data = {};
    if (frameworkData && typeof frameworkData === "object") {
      data.frameworkData = frameworkData;
    }
    if (["choose", "active", "completed"].includes(journeyStage)) {
      data.journeyStage = journeyStage;
      if (journeyStage === "completed") {
        data.completedAt = new Date();
      }
    }
    if (typeof reflection === "string") {
      data.reflection = reflection.slice(0, 2000);
    }

    const updated = await traceStep(
      req.log,
      "db_update_journey",
      () =>
        prisma.session.update({
          where: { id: sessionId },
          data,
          include: {
            tasks: { orderBy: { stepOrder: "asc" } },
            parkedWorries: true,
          },
        }),
      { sessionId }
    );

    res.json({ session: updated, requestId: req.requestId });
  } catch (err) {
    req.log.error("Journey update failed", { step: "journey_update", err });
    res.status(500).json({
      error: "Could not save journey progress.",
      requestId: req.requestId,
    });
  }
});

// 9. List & Fetch Sessions (for resuming past journeys)
app.get("/api/sessions", async (req, res) => {
  try {
    const sessions = await traceStep(req.log, "db_list_sessions", () =>
      prisma.session.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        include: {
          tasks: { orderBy: { stepOrder: "asc" } },
        },
      })
    );
    res.json({ sessions, requestId: req.requestId });
  } catch (err) {
    req.log.error("Failed listing sessions", { step: "sessions_list", err });
    res.status(500).json({
      error: "Could not load past journeys.",
      requestId: req.requestId,
    });
  }
});

app.get("/api/sessions/:id", async (req, res) => {
  try {
    const sessionId = parsePositiveInt(req.params.id);
    if (!sessionId) {
      return res.status(400).json({
        error: "Invalid session ID.",
        requestId: req.requestId,
      });
    }
    const session = await traceStep(
      req.log,
      "db_get_session",
      () =>
        prisma.session.findUnique({
          where: { id: sessionId },
          include: {
            tasks: { orderBy: { stepOrder: "asc" } },
            parkedWorries: true,
          },
        }),
      { sessionId }
    );
    if (!session) {
      return res.status(404).json({
        error: "Session not found.",
        requestId: req.requestId,
      });
    }
    res.json({ session, requestId: req.requestId });
  } catch (err) {
    req.log.error("Failed fetching session", { step: "session_get", err });
    res.status(500).json({
      error: "Could not load journey.",
      requestId: req.requestId,
    });
  }
});

// 10. Log & Summarize Pomodoro / Deep Work Focus Blocks
app.post("/api/focus-blocks", async (req, res) => {
  try {
    const {
      sessionId,
      framework = "pomodoro",
      label = "Focus Sprint",
      mode = "focus",
      durationMinutes = 25,
    } = req.body || {};

    const safeMode = ["focus", "short_break", "long_break"].includes(mode)
      ? mode
      : "focus";
    const safeDuration = Math.min(Math.max(Number(durationMinutes) || 25, 1), 180);
    const safeLabel =
      typeof label === "string" && label.trim()
        ? label.trim().slice(0, 180)
        : "Focus Sprint";
    const safeSessionId = sessionId ? parsePositiveInt(sessionId) : null;

    const block = await traceStep(
      req.log,
      "db_create_focus_block",
      () =>
        prisma.$transaction(async (tx) => {
          const created = await tx.focusBlock.create({
            data: {
              sessionId: safeSessionId,
              framework: FRAMEWORK_MAP.has(framework) ? framework : "pomodoro",
              label: safeLabel,
              mode: safeMode,
              durationMinutes: safeDuration,
              completed: true,
            },
          });

          if (safeMode === "focus") {
            await tx.evidenceLog.create({
              data: {
                actionTaken: `Completed ${safeDuration}m focus sprint: ${safeLabel}`,
                blocker: "distraction",
                framework: FRAMEWORK_MAP.has(framework) ? framework : "pomodoro",
              },
            });
          }
          return created;
        }),
      { mode: safeMode, durationMinutes: safeDuration }
    );

    res.status(201).json({ block, requestId: req.requestId });
  } catch (err) {
    req.log.error("Failed logging focus block", { step: "focus_block_create", err });
    res.status(500).json({
      error: "Could not save focus session.",
      requestId: req.requestId,
    });
  }
});

app.get("/api/focus-blocks/summary", async (req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [todayAgg, totalAgg, recentBlocks] = await traceStep(
      req.log,
      "db_fetch_focus_summary",
      () =>
        Promise.all([
          prisma.focusBlock.aggregate({
            where: { mode: "focus", createdAt: { gte: startOfToday } },
            _count: { id: true },
            _sum: { durationMinutes: true },
          }),
          prisma.focusBlock.aggregate({
            where: { mode: "focus" },
            _count: { id: true },
            _sum: { durationMinutes: true },
          }),
          prisma.focusBlock.findMany({
            where: { mode: "focus" },
            orderBy: { createdAt: "desc" },
            take: 10,
          }),
        ])
    );

    res.json({
      todayCount: todayAgg._count.id || 0,
      todayMinutes: todayAgg._sum.durationMinutes || 0,
      totalCount: totalAgg._count.id || 0,
      totalMinutes: totalAgg._sum.durationMinutes || 0,
      recentBlocks,
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Failed loading focus summary", {
      step: "focus_block_summary",
      err,
    });
    res.status(500).json({
      error: "Could not load focus summary.",
      requestId: req.requestId,
    });
  }
});

// 11. Complete Current Micro-Task -> Log to Evidence Locker -> Unlock Next
app.post("/api/tasks/:id/complete", async (req, res) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return res.status(400).json({
        error: "Invalid task ID.",
        requestId: req.requestId,
      });
    }

    const outcome = await traceStep(
      req.log,
      "db_complete_task_tx",
      () =>
        prisma.$transaction(async (tx) => {
          const existing = await tx.microTask.findUnique({
            where: { id: taskId },
            include: { session: true },
          });
          if (!existing) return { status: 404, error: "Task not found." };

          if (existing.status === "LOCKED") {
            return {
              status: 409,
              error: "Complete the previous step before this one.",
            };
          }

          if (existing.status !== "COMPLETED") {
            await tx.microTask.update({
              where: { id: taskId },
              data: { status: "COMPLETED", completedAt: new Date() },
            });

            await tx.evidenceLog.create({
              data: {
                actionTaken: existing.physicalAction,
                blocker: existing.session.detectedState,
                framework: existing.session.selectedFramework || "two_minute_rule",
              },
            });

            const nextTask = await tx.microTask.findFirst({
              where: {
                sessionId: existing.sessionId,
                stepOrder: existing.stepOrder + 1,
              },
            });

            if (nextTask && nextTask.status === "LOCKED") {
              await tx.microTask.update({
                where: { id: nextTask.id },
                data: { status: "ACTIVE" },
              });
            }
          }

          const updatedTasks = await tx.microTask.findMany({
            where: { sessionId: existing.sessionId },
            orderBy: { stepOrder: "asc" },
          });

          const allDone =
            updatedTasks.length > 0 &&
            updatedTasks.every((t) => t.status === "COMPLETED");

          if (allDone && existing.session.journeyStage !== "completed") {
            await tx.session.update({
              where: { id: existing.sessionId },
              data: { journeyStage: "completed", completedAt: new Date() },
            });
          }

          return { status: 200, tasks: updatedTasks, allDone };
        }),
      { taskId }
    );

    if (outcome.error) {
      return res.status(outcome.status).json({
        error: outcome.error,
        requestId: req.requestId,
      });
    }

    res.json({
      tasks: outcome.tasks,
      allDone: outcome.allDone,
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Task completion failed", {
      step: "task_complete",
      taskId: req.params.id,
      err,
    });
    res.status(500).json({
      error: "Could not complete task.",
      requestId: req.requestId,
    });
  }
});

// 12. Recovery Mode: "I'm Stuck" -> Shrink the active task further
app.post("/api/tasks/:id/shrink", aiLimiter, async (req, res) => {
  try {
    const taskId = parsePositiveInt(req.params.id);
    if (!taskId) {
      return res.status(400).json({
        error: "Invalid task ID.",
        requestId: req.requestId,
      });
    }

    const existing = await traceStep(
      req.log,
      "db_find_task_for_shrink",
      () => prisma.microTask.findUnique({ where: { id: taskId } }),
      { taskId }
    );
    if (!existing) {
      return res.status(404).json({
        error: "Task not found.",
        requestId: req.requestId,
      });
    }
    if (existing.status !== "ACTIVE") {
      return res.status(409).json({
        error: "Only the active step can be simplified.",
        requestId: req.requestId,
      });
    }

    const easier = await simplifyStuckTask(existing.physicalAction, req.requestId);
    const updated = await traceStep(
      req.log,
      "db_update_shrunk_task",
      () =>
        prisma.microTask.update({
          where: { id: taskId },
          data: {
            physicalAction: easier.physicalAction,
            durationMinutes: easier.durationMinutes || 2,
          },
        }),
      { taskId }
    );

    res.json({ task: updated, requestId: req.requestId });
  } catch (err) {
    req.log.error("Task simplify failed", {
      step: "task_shrink",
      taskId: req.params.id,
      err,
    });
    const authErr = isAiAuthError(err);
    res.status(authErr ? 502 : 500).json({
      error: authErr
        ? "Sarvam API key was rejected (403). Update SARVAM_API_KEY in backend/.env and restart the server."
        : "Could not simplify task.",
      requestId: req.requestId,
    });
  }
});

// 13. Mark a Parked Worry as Resolved
app.post("/api/worries/:id/resolve", async (req, res) => {
  try {
    const worryId = parsePositiveInt(req.params.id);
    if (!worryId) {
      return res.status(400).json({
        error: "Invalid worry ID.",
        requestId: req.requestId,
      });
    }

    const existing = await traceStep(
      req.log,
      "db_find_worry",
      () => prisma.worryItem.findUnique({ where: { id: worryId } }),
      { worryId }
    );
    if (!existing) {
      return res.status(404).json({
        error: "Worry item not found.",
        requestId: req.requestId,
      });
    }

    const worry = await traceStep(
      req.log,
      "db_resolve_worry",
      () =>
        prisma.worryItem.update({
          where: { id: worryId },
          data: { resolved: true },
        }),
      { worryId }
    );

    res.json({ worry, requestId: req.requestId });
  } catch (err) {
    req.log.error("Worry resolve failed", {
      step: "worry_resolve",
      worryId: req.params.id,
      err,
    });
    res.status(500).json({
      error: "Could not resolve worry.",
      requestId: req.requestId,
    });
  }
});

// 14. Fetch Evidence Locker, Dashboard Stats, Worries & Recent Journeys
app.get("/api/evidence", async (req, res) => {
  try {
    const [
      wins,
      totalWins,
      worries,
      focusAgg,
      focusDates,
      winDates,
      recentSessions,
      completedJourneys,
    ] = await traceStep(req.log, "db_fetch_dashboard", () =>
      Promise.all([
        prisma.evidenceLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
        prisma.evidenceLog.count(),
        prisma.worryItem.findMany({
          where: { resolved: false },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        prisma.focusBlock.aggregate({
          where: { mode: "focus" },
          _count: { id: true },
          _sum: { durationMinutes: true },
        }),
        prisma.focusBlock.findMany({
          where: { mode: "focus" },
          select: { createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 365,
        }),
        prisma.evidenceLog.findMany({
          select: { createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 365,
        }),
        prisma.session.findMany({
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { tasks: { orderBy: { stepOrder: "asc" } } },
        }),
        prisma.session.count({ where: { journeyStage: "completed" } }),
      ])
    );

    const allDates = [
      ...winDates.map((w) => w.createdAt),
      ...focusDates.map((b) => b.createdAt),
    ];

    res.json({
      wins,
      worries,
      recentSessions,
      stats: {
        totalWins,
        totalFocusMinutes: focusAgg._sum.durationMinutes || 0,
        pomodorosCompleted: focusAgg._count.id || 0,
        completedJourneys,
        streakDays: computeStreakDays(allDates),
      },
      requestId: req.requestId,
    });
  } catch (err) {
    req.log.error("Evidence Locker fetch failed", {
      step: "evidence_fetch",
      err,
    });
    res.status(500).json({
      error: "Could not load Evidence Locker.",
      requestId: req.requestId,
    });
  }
});

// 15. 404 Handler
app.use((req, res) => {
  req.log.warn("Route not found", {
    step: "not_found",
    method: req.method,
    path: req.originalUrl,
  });
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    requestId: req.requestId,
  });
});

// 16. Global Error Handler
app.use((err, req, res, _next) => {
  const log = req.log || serverLog;
  const statusCode = err?.status || err?.statusCode || 500;
  log.error("Unhandled Express error", {
    step: "express_error_handler",
    statusCode,
    path: req.originalUrl,
    err,
  });
  res.status(statusCode).json({
    error:
      statusCode === 413
        ? "Audio or request payload is too large (max 15 MB for voice recordings)."
        : statusCode === 400
          ? "Malformed request body."
          : "Internal server error.",
    requestId: req.requestId,
  });
});

process.on("unhandledRejection", (reason) => {
  serverLog.error("Unhandled Promise Rejection", {
    step: "unhandled_rejection",
    err: reason instanceof Error ? reason : new Error(String(reason)),
  });
});

process.on("uncaughtException", (err) => {
  serverLog.error("Uncaught Exception", {
    step: "uncaught_exception",
    err,
  });
  process.exit(1);
});

const PORT = Number(process.env.PORT) || 4000;
const server = app.listen(PORT, () => {
  serverLog.info("Action Coach API listening", {
    step: "server_start",
    port: PORT,
    nodeEnv: process.env.NODE_ENV || "development",
    rateLimitWindowMs: apiWindowMs,
    apiMax,
    aiMax,
  });

  prisma
    .$connect()
    .then(() => {
      serverLog.info("Database connection verified on startup", {
        step: "db_startup_check",
      });
    })
    .catch((err) => {
      serverLog.error("Database connection FAILED on startup — verify DATABASE_URL and MySQL", {
        step: "db_startup_check",
        err,
      });
    });
});

function gracefulShutdown(signal) {
  serverLog.warn("Graceful shutdown initiated", { step: "server_shutdown", signal });
  server.close(async () => {
    try {
      await prisma.$disconnect();
      serverLog.info("Database disconnected cleanly", { step: "server_shutdown" });
    } catch (err) {
      serverLog.error("Error disconnecting database", { step: "server_shutdown", err });
    }
    process.exit(0);
  });

  setTimeout(() => {
    serverLog.warn("Forcing exit after shutdown timeout", { step: "server_shutdown" });
    process.exit(1);
  }, 5000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
