ALTER TABLE "StudentProfile"
  ADD COLUMN "trainingSetupCompletedAt" TIMESTAMP(3),
  ADD COLUMN "trainingPreferences" JSONB;
