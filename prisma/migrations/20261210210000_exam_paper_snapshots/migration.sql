CREATE TABLE "ExamPaperSnapshot" (
  "dailyExamId" TEXT PRIMARY KEY REFERENCES "DailyExam"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "questions" JSONB NOT NULL
);

CREATE TABLE "ActivityCharge" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "operation" TEXT NOT NULL, "cost" INTEGER NOT NULL CHECK ("cost" > 0), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "prompt" TEXT, "reply" TEXT, "examId" TEXT, PRIMARY KEY ("userId","operation")
);
CREATE INDEX "ActivityCharge_userId_examId_createdAt_idx" ON "ActivityCharge" ("userId","examId","createdAt");
