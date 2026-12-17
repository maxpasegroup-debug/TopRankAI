ALTER TABLE "ActivityCharge"
  DROP CONSTRAINT "ActivityCharge_cost_check",
  ADD CONSTRAINT "ActivityCharge_cost_check" CHECK (
    "cost" > 0 OR ("cost" = 0 AND (
      ("paperState" IS NOT DISTINCT FROM 'refunded' AND "operation" LIKE 'prepare/%') OR
      ("paperState" IS NULL AND "gameDifficulty" IS NOT NULL AND "operation" LIKE 'game/%') OR
      ("paperState" IS NULL AND "operation" LIKE 'eva/%' AND "prompt" IS NOT NULL AND "reply" IS NOT NULL) OR
      ("paperState" IS NOT NULL AND "paperState" IN ('pending', 'delivered') AND "operation" LIKE 'prepare/%'
        AND ("paperDebit" ? 'confirmedCost') IS TRUE)
    ))
  );
