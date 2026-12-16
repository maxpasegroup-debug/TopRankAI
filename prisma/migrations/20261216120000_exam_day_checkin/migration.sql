ALTER TABLE "StudyDream" ADD COLUMN "priorAttempt" JSONB, ADD COLUMN "waitingForResult" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StudentProfile" ADD COLUMN "focusDreamCode" TEXT;
CREATE TABLE "ExamDayCheckIn" (
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "code" TEXT NOT NULL,
  "targetDate" DATE NOT NULL,
  "remindOn" DATE,
  "remindAfter" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "experience" TEXT,
  "helpfulness" TEXT,
  "coachingStyle" TEXT,
  "feedback" TEXT,
  "decision" TEXT,
  "nextDreamCode" TEXT,
  PRIMARY KEY ("userId", "code", "targetDate")
);
CREATE INDEX "ExamDayCheckIn_userId_completedAt_idx" ON "ExamDayCheckIn"("userId", "completedAt");
