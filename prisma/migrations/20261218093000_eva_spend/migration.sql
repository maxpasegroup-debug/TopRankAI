CREATE TABLE "AiSpend" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "period" TEXT NOT NULL, "tier" TEXT NOT NULL, "bucket" TEXT NOT NULL,
  "operation" TEXT NOT NULL, "requestKey" TEXT NOT NULL, "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL, "reserved" INTEGER NOT NULL, "committed" INTEGER NOT NULL,
  "actual" INTEGER, "status" TEXT NOT NULL DEFAULT 'HELD',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "settledAt" TIMESTAMP(3), "input" INTEGER, "output" INTEGER,
  "cacheRead" INTEGER, "cacheWrite" INTEGER, "fx" INTEGER NOT NULL,
  CHECK ("reserved" > 0 AND "committed" >= 0 AND "actual" >= 0)
);
CREATE UNIQUE INDEX "AiSpend_userId_requestKey_key" ON "AiSpend"("userId","requestKey");
CREATE INDEX "AiSpend_userId_period_bucket_idx" ON "AiSpend"("userId","period","bucket");
CREATE INDEX "AiSpend_createdAt_idx" ON "AiSpend"("createdAt");
