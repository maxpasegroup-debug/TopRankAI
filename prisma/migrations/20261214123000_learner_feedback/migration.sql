CREATE TYPE "FeedbackCategory" AS ENUM ('FEEDBACK', 'BUG_REPORT', 'SUGGESTION');
ALTER TABLE "HelpRequest"
  ADD COLUMN "category" "FeedbackCategory",
  ADD COLUMN "firstReadAt" TIMESTAMP(3),
  ADD COLUMN "firstReadById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "HelpRequest_category_createdAt_idx" ON "HelpRequest"("category", "createdAt");
CREATE TABLE "FeedbackImage" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL REFERENCES "HelpRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER NOT NULL,
  "digest" TEXT NOT NULL,
  "objectKey" TEXT NOT NULL
);
CREATE UNIQUE INDEX "FeedbackImage_requestId_position_key" ON "FeedbackImage"("requestId", "position");
CREATE UNIQUE INDEX "FeedbackImage_objectKey_key" ON "FeedbackImage"("objectKey");
