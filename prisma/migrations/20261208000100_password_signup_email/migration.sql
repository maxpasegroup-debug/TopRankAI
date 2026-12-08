BEGIN;

ALTER TABLE "EmailOtpChallenge"
  DROP CONSTRAINT "EmailOtpChallenge_purpose_check",
  ADD CONSTRAINT "EmailOtpChallenge_purpose_check"
    CHECK ("purpose" IN ('SIGNUP', 'RESET', 'PASSWORD_SIGNUP')),
  DROP CONSTRAINT "EmailOtpChallenge_proof",
  ADD CONSTRAINT "EmailOtpChallenge_proof" CHECK (
    "verifiedAt" IS NULL OR "proofHash" IS NOT NULL OR
    ("purpose" = 'PASSWORD_SIGNUP' AND "consumedAt" IS NOT NULL)
  );

ALTER TABLE "PinAttemptWindow"
  DROP CONSTRAINT "PinAttemptWindow_count_check",
  ADD CONSTRAINT "PinAttemptWindow_count_check" CHECK (
    "count" BETWEEN 0 AND CASE
      WHEN "id" IN ('mail:signup:global', 'mail:recovery:global', 'mail:reset:global', 'mail:draft-password:global') THEN 160
      WHEN "id" LIKE 'mail:reset:%:day' THEN 20
      ELSE 10
    END
  );

COMMIT;
