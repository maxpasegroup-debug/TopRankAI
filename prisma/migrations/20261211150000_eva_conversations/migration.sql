ALTER TABLE "ActivityCharge" ADD COLUMN "threadId" TEXT;
CREATE INDEX "ActivityCharge_userId_examId_threadId_createdAt_idx" ON "ActivityCharge"("userId","examId","threadId","createdAt");
