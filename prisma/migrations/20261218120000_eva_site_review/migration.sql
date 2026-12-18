CREATE TABLE "EvaSiteReview" (
  "day" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "finishedAt" TIMESTAMP(3),
  "summary" JSONB,
  "suggestions" JSONB,
  CONSTRAINT "EvaSiteReview_pkey" PRIMARY KEY ("day")
);
