ALTER TYPE "FeedbackCategory" ADD VALUE 'EVA_SUPPORT';
ALTER TABLE "HelpRequest" ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN "guestHash" TEXT, ADD COLUMN "autoReply" TEXT,
  ADD CONSTRAINT "HelpRequest_owner" CHECK (num_nonnulls("userId", "guestHash") = 1);
CREATE UNIQUE INDEX "HelpRequest_guestHash_requestKey_key" ON "HelpRequest"("guestHash","requestKey");
CREATE INDEX "HelpRequest_guestHash_createdAt_idx" ON "HelpRequest"("guestHash","createdAt");
ALTER TABLE "BillingCheckout" ADD COLUMN "billingMonths" INTEGER NOT NULL DEFAULT 1;
