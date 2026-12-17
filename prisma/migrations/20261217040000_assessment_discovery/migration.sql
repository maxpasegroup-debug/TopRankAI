ALTER TABLE "StudentProfile" ADD COLUMN "assessmentProfile" JSONB;
ALTER TABLE "LearningCheck" ADD COLUMN "discovery" JSONB;

CREATE TABLE "AssessmentPolicy" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "rules" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
