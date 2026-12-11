ALTER TABLE "User" ADD COLUMN "emptyAudioPreview" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CandidateExamTarget" ADD COLUMN "paperGapMinutes" INTEGER NOT NULL DEFAULT 45 CHECK ("paperGapMinutes" BETWEEN 5 AND 1440);
ALTER TABLE "PaperPreparation" ADD COLUMN "targetId" TEXT, ADD COLUMN "sittingKey" TEXT, ADD COLUMN "opensAt" TIMESTAMP(3), ADD COLUMN "level" "PreparationLevel";
CREATE INDEX "PaperPreparation_sittingKey_state_idx" ON "PaperPreparation"("sittingKey","state");
UPDATE "PaperPreparation" SET state='superseded', lease=NULL WHERE state='pending' AND kind IN ('SINGLE_CHOICE','NUMERICAL');
