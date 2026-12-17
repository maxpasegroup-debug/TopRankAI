ALTER TABLE "HelpRequest" ADD COLUMN "respondedAt" TIMESTAMP(3),
    ADD COLUMN "adminClearedAt" TIMESTAMP(3);

-- Earlier versions stored the answer on the question, without a separate send time.
UPDATE "HelpRequest" SET "respondedAt" = "updatedAt" WHERE "response" IS NOT NULL;

CREATE INDEX "HelpRequest_userId_respondedAt_idx" ON "HelpRequest"("userId", "respondedAt");
CREATE INDEX "HelpRequest_guestHash_respondedAt_idx" ON "HelpRequest"("guestHash", "respondedAt");
