BEGIN;
DROP TABLE "BadgeCheck", "UserAchievement", "AchievementDefinition";
DROP TYPE "AchievementMetric";
ALTER TYPE "NotificationType" RENAME TO "RetiredNotificationType";
CREATE TYPE "NotificationType" AS ENUM ('DAILY_EXAM','MISSED_EXAM','REVISION','TARGET','STREAK','PERFORMANCE','EXAM_DATE','MOCK','SYSTEM');
ALTER TABLE "Notification" ALTER COLUMN type TYPE "NotificationType" USING type::text::"NotificationType";
DROP TYPE "RetiredNotificationType";
COMMIT;
