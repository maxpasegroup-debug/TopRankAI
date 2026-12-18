CREATE TABLE "EvaStudentReview" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "evidence" JSONB NOT NULL,
  "advice" JSONB,
  "focus" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EvaStudentReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EvaStudentReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EvaStudentReview_userId_day_key" ON "EvaStudentReview"("userId", "day");
CREATE INDEX "EvaStudentReview_day_status_updatedAt_idx" ON "EvaStudentReview"("day","status","updatedAt");
CREATE INDEX "EvaStudentReview_day_focus_idx" ON "EvaStudentReview"("day","focus");
