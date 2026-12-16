CREATE TABLE "BrainRetry" (
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "day" TEXT NOT NULL,
  "game" TEXT NOT NULL,
  "attempt" INTEGER NOT NULL CHECK ("attempt" > 0),
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "answerReview" JSONB,
  CONSTRAINT "BrainRetry_pkey" PRIMARY KEY ("userId", "day", "game", "attempt")
);

CREATE UNIQUE INDEX "BrainRetry_active" ON "BrainRetry" ("userId", "day", "game")
  WHERE "finishedAt" IS NULL;
