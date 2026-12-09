ALTER TABLE "AccountConsent"
  DROP CONSTRAINT "AccountConsent_age_check",
  DROP CONSTRAINT "AccountConsent_guardian_check",
  ADD CONSTRAINT "AccountConsent_age_check"
    CHECK ("ageBand" IN ('UNDER_13', '13_TO_17', '15_TO_17', '18_PLUS')),
  ADD CONSTRAINT "AccountConsent_guardian_check"
    CHECK ("ageBand" IN ('15_TO_17', '18_PLUS') OR "guardianGrantId" IS NOT NULL);
