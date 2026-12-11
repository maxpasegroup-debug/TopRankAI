CREATE TABLE "LearnerExamNote" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "source" TEXT NOT NULL, "questionId" TEXT NOT NULL,
  "attemptId" TEXT REFERENCES "ExamAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "rankingDay" TEXT, "examId" TEXT NOT NULL, "examName" TEXT NOT NULL, "paperTitle" TEXT NOT NULL,
  "topic" TEXT NOT NULL, "stem" TEXT NOT NULL, "content" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1, "updatedAt" TIMESTAMP(3) NOT NULL,
  FOREIGN KEY ("rankingDay","userId") REFERENCES "WeeklyRankEntry"("day","userId") ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK (num_nonnulls("attemptId","rankingDay") = 1)
);
CREATE UNIQUE INDEX "LearnerExamNote_userId_source_questionId_key" ON "LearnerExamNote"("userId","source","questionId");
CREATE INDEX "LearnerExamNote_userId_updatedAt_idx" ON "LearnerExamNote"("userId","updatedAt");

UPDATE "Notification" SET "href" = '/app/notes'
WHERE "href" ~ '^/(app/(learn|syllabus)|learn)(/|[?#]|$)';
