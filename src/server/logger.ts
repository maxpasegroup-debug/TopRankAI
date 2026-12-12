import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "warn" : "info"),
  base: undefined,
  redact: {
    paths: ["password", "passwordHash", "token", "authorization", "cookie", "email", "apiKey", "secret", "headers", "body", "query", "err", "error", "userId", "attemptId", "job", "databaseUrl"]
      .flatMap(field => [field, "*." + field, "*.*." + field]),
    remove: true,
  },
});
