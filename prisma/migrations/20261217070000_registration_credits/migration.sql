BEGIN;
ALTER TABLE "Subscription" ADD COLUMN "loginBonusAt" TIMESTAMP(3), ADD COLUMN "bonusSeenAt" TIMESTAMP(3);
-- Each student receives one grant, including students registered before wallets existed.
INSERT INTO "Subscription" ("id","userId","plan","status","features","loginBonusAt","updatedAt")
SELECT 'welcome-' || u.id, u.id,'FREE','ACTIVE','{"extraCredits":10}'::jsonb,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
FROM "User" u WHERE u.role IN ('CANDIDATE','STUDENT')
ON CONFLICT ("userId") DO UPDATE SET
  "features" = (CASE WHEN jsonb_typeof("Subscription"."features") = 'object' THEN "Subscription"."features" ELSE '{}'::jsonb END)
    || jsonb_build_object('extraCredits',10 + CASE
       WHEN "Subscription"."features"->>'extraCredits' ~ '^[0-9]+$' THEN ("Subscription"."features"->>'extraCredits')::bigint
       ELSE 0 END),
  "loginBonusAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
WHERE "Subscription"."loginBonusAt" IS NULL;
COMMIT;
