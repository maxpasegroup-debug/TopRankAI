CREATE TABLE "QuestionBankCheck" (
  "questionId" TEXT PRIMARY KEY REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "fingerprint" TEXT NOT NULL CHECK ("fingerprint" ~ '^[a-f0-9]{64}$'),
  "reviewer" TEXT NOT NULL,
  "auditId" TEXT NOT NULL,
  "passed" BOOLEAN NOT NULL,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "QuestionBankCheck_passed_checkedAt_idx" ON "QuestionBankCheck" ("passed","checkedAt");
