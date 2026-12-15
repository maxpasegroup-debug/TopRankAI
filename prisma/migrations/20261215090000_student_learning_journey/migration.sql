ALTER TABLE "AudioSession" ADD COLUMN "completedAt" TIMESTAMP(3), ADD COLUMN "lastPlayedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE "LearningCheck" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "scope" TEXT NOT NULL, "kind" TEXT NOT NULL, "items" JSONB NOT NULL, "answers" JSONB, "result" JSONB,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "submittedAt" TIMESTAMP(3), "reviewedAt" TIMESTAMP(3)
);
CREATE INDEX "LearningCheck_userId_scope_startedAt_idx" ON "LearningCheck"("userId","scope","startedAt");
CREATE UNIQUE INDEX "LearningCheck_one_open_per_scope" ON "LearningCheck"("userId","scope") WHERE "submittedAt" IS NULL;
