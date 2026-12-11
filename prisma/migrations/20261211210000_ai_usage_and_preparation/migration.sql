ALTER TABLE "AIUsageLog" ADD COLUMN "inputTokens" INTEGER, ADD COLUMN "outputTokens" INTEGER, ADD COLUMN "cachedTokens" INTEGER, ADD COLUMN "estimatedUsd" DECIMAL(14,8);

ALTER TABLE "Question" ADD COLUMN "figureAlt" TEXT;
CREATE TABLE "QuestionFigure" ("questionId" TEXT PRIMARY KEY REFERENCES "Question"("id") ON DELETE CASCADE, "png" BYTEA NOT NULL);
CREATE TABLE "PaperPreparation" ("id" TEXT PRIMARY KEY,"day" TEXT NOT NULL,"examId" TEXT NOT NULL,"part" TEXT NOT NULL,"section" INTEGER NOT NULL,"slot" INTEGER NOT NULL,"batch" INTEGER NOT NULL,"kind" TEXT NOT NULL,"quantity" INTEGER NOT NULL,"written" INTEGER NOT NULL DEFAULT 0,"failures" INTEGER NOT NULL DEFAULT 0,"lease" TEXT,"availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"state" TEXT NOT NULL DEFAULT 'pending',"detail" TEXT);
CREATE INDEX "PaperPreparation_day_state_availableAt_idx" ON "PaperPreparation"("day","state","availableAt");

ALTER TABLE "PaperPreparation" ADD COLUMN "items" JSONB;

ALTER TABLE "SyllabusSource" ADD COLUMN "contentHash" TEXT;

ALTER TABLE "StudentProfile" ADD COLUMN "welcomePlansPending" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StudentProfile" ALTER COLUMN "welcomePlansPending" SET DEFAULT true;

CREATE TABLE "PushDevice" (
  endpoint TEXT PRIMARY KEY, "sessionId" TEXT NOT NULL REFERENCES "Session"(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL, auth TEXT NOT NULL
);
CREATE INDEX "PushDevice_sessionId_idx" ON "PushDevice"("sessionId");
CREATE TABLE "PushDelivery" (
  "notificationId" TEXT NOT NULL REFERENCES "Notification"(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL REFERENCES "PushDevice"(endpoint) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0, "dueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("notificationId", endpoint)
);
CREATE INDEX "PushDelivery_dueAt_idx" ON "PushDelivery"("dueAt");
CREATE FUNCTION queue_notification_push() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "PushDelivery" ("notificationId", endpoint)
  SELECT NEW.id, d.endpoint FROM "PushDevice" d JOIN "Session" s ON s.id = d."sessionId"
  WHERE s."userId" = NEW."userId" AND s."revokedAt" IS NULL AND s."expiresAt" > CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER queue_notification_push AFTER INSERT ON "Notification"
FOR EACH ROW EXECUTE FUNCTION queue_notification_push();
