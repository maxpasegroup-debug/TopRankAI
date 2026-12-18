CREATE TABLE "CoachingRule" (
 "id" TEXT PRIMARY KEY,
 "observationsFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "intervals" INTEGER[] DEFAULT ARRAY[1,3,7,14,30]::INTEGER[],
 "retiredIdeas" TEXT[] DEFAULT ARRAY[]::TEXT[],
 "updatedAt" TIMESTAMP(3) NOT NULL
);
INSERT INTO "CoachingRule" ("id","observationsFrom","updatedAt")
SELECT 'current', COALESCE(MAX(("summary"->>'observationsFrom')::timestamptz AT TIME ZONE 'UTC'), CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), CURRENT_TIMESTAMP
FROM "EvaSiteReview";
CREATE TABLE "CoachingPreference" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "examId" TEXT NOT NULL REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "minutes" INTEGER NOT NULL, "goal" TEXT NOT NULL, "resumeDay" TEXT,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("userId","examId")
);
CREATE TABLE "CoachingDrill" (
 "id" TEXT PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "examId" TEXT NOT NULL REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "concept" TEXT NOT NULL, "sourceId" TEXT NOT NULL, "questionId" TEXT NOT NULL,
 "reflection" TEXT NOT NULL, "stage" INTEGER NOT NULL,
 "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "submittedAt" TIMESTAMP(3),
 "selection" INTEGER, "correct" BOOLEAN, "dueDay" TEXT, "version" TEXT NOT NULL
);
CREATE UNIQUE INDEX "CoachingDrill_userId_questionId_key" ON "CoachingDrill"("userId","questionId");
CREATE INDEX "CoachingDrill_userId_examId_issuedAt_idx" ON "CoachingDrill"("userId","examId","issuedAt");
