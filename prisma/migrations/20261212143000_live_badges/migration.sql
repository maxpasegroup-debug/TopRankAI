-- Queue only new milestones. Existing accounts keep their original award dates.
CREATE TABLE "BadgeCheck" (
  id BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "eventAt" TIMESTAMP(3) NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "BadgeCheck_dueAt_idx" ON "BadgeCheck"("dueAt");
CREATE INDEX "BadgeCheck_userId_idx" ON "BadgeCheck"("userId");
CREATE FUNCTION queue_badge_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "BadgeCheck" ("userId","eventAt") VALUES (NEW."userId", (to_jsonb(NEW)->>TG_ARGV[0])::timestamp);
  RETURN NEW;
END;
$$;
CREATE TRIGGER submitted_badges AFTER INSERT OR UPDATE OF status ON "ExamAttempt"
  FOR EACH ROW WHEN (NEW.status='SUBMITTED' AND NEW."submittedAt" IS NOT NULL)
  EXECUTE FUNCTION queue_badge_check('submittedAt');
CREATE TRIGGER ranked_badges AFTER INSERT ON "WeeklyRankEntry"
  FOR EACH ROW EXECUTE FUNCTION queue_badge_check('submittedAt');
CREATE TRIGGER solved_badges AFTER INSERT ON "BrainGameResult"
  FOR EACH ROW EXECUTE FUNCTION queue_badge_check('solvedAt');
CREATE TRIGGER subscription_badges AFTER INSERT OR UPDATE OF plan,status,"startsAt" ON "Subscription"
  FOR EACH ROW WHEN (NEW.status='ACTIVE' AND NEW.plan IN ('STANDARD_MONTHLY','PRO_MONTHLY'))
  EXECUTE FUNCTION queue_badge_check('startsAt');

-- PostgreSQL sends these signals only after the writing transaction commits.
CREATE FUNCTION signal_toprank_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_ARGV[0] = 'ranking' THEN
    PERFORM pg_notify('toprank_update','ranking');
  ELSE
    PERFORM pg_notify('toprank_update','user/' || NEW."userId");
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER inbox_changed AFTER INSERT OR UPDATE OF "readAt" ON "Notification"
  FOR EACH ROW EXECUTE FUNCTION signal_toprank_update('inbox');
CREATE TRIGGER subscription_changed AFTER INSERT OR UPDATE ON "Subscription"
  FOR EACH ROW EXECUTE FUNCTION signal_toprank_update('inbox');
CREATE TRIGGER ranking_ready AFTER INSERT ON "WeeklyRankPaper"
  FOR EACH ROW EXECUTE FUNCTION signal_toprank_update('ranking');
CREATE TRIGGER leaderboard_changed AFTER INSERT ON "WeeklyRankEntry"
  FOR EACH ROW EXECUTE FUNCTION signal_toprank_update('ranking');
