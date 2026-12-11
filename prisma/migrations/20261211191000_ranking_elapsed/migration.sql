ALTER TABLE "WeeklyRankEntry" ADD COLUMN "elapsedSeconds" INTEGER;
ALTER TABLE "ActivityCharge" ADD COLUMN "rankingStartedAt" TIMESTAMP(3);

UPDATE "WeeklyRankEntry" e
SET "elapsedSeconds" = floor(extract(epoch FROM e."submittedAt" - a."createdAt"))::integer
FROM "ActivityCharge" a
WHERE a."userId" = e."userId" AND a.operation = 'sunday/' || e.day
  AND a."createdAt" <= e."submittedAt";
