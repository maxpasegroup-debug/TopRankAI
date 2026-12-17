ALTER TYPE "QuestionType" ADD VALUE 'DRAWING';
ALTER TYPE "QuestionType" ADD VALUE 'WRITTEN';
ALTER TYPE "AnswerStatus" ADD VALUE 'EVALUATED' BEFORE 'CORRECT';
ALTER TABLE "UserAnswer" ADD COLUMN "evaluation" TEXT;
CREATE TABLE "ExamDrawing" (
    "id" TEXT PRIMARY KEY,
    "attemptId" TEXT NOT NULL REFERENCES "ExamAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "questionId" TEXT NOT NULL,
    "png" BYTEA NOT NULL,
    UNIQUE ("attemptId", "questionId")
);
ALTER TABLE "ExamAttempt" ADD COLUMN "reviewStartedAt" TIMESTAMP(3);
