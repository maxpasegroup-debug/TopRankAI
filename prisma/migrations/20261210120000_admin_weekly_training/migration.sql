ALTER TABLE "StudioRecording" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE "WeeklyRankPaper" ("day" TEXT PRIMARY KEY,"questions" JSONB NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE "WeeklyRankEntry" ("day" TEXT NOT NULL REFERENCES "WeeklyRankPaper"("day") ON DELETE RESTRICT ON UPDATE CASCADE,"userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,"score" INT NOT NULL CHECK ("score" >= 0),"submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY ("day","userId"));
CREATE INDEX "WeeklyRankEntry_day_score_idx" ON "WeeklyRankEntry"("day","score");
CREATE TABLE "OperatingExpense" ("id" TEXT PRIMARY KEY,"label" TEXT NOT NULL,"amountPaise" INT NOT NULL CHECK ("amountPaise" > 0),"incurredOn" DATE NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "OperatingExpense_incurredOn_idx" ON "OperatingExpense"("incurredOn");
