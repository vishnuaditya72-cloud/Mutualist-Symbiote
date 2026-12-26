import { PrismaClient } from "@prisma/client";
import { createLogger } from "./logger.js";

const dbLog = createLogger("db");

export const prisma = new PrismaClient({
  log: [
    { emit: "event", level: "error" },
    { emit: "event", level: "warn" },
  ],
});

prisma.$on("error", (e) => {
  dbLog.error("Prisma database error", {
    step: "prisma_error",
    target: e.target,
    message: e.message,
  });
});

prisma.$on("warn", (e) => {
  dbLog.warn("Prisma database warning", {
    step: "prisma_warn",
    target: e.target,
    message: e.message,
  });
});
