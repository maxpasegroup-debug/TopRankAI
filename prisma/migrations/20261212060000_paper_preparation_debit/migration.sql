ALTER TABLE "ActivityCharge" ADD COLUMN "paperState" TEXT, ADD COLUMN "paperDebit" JSONB;
CREATE INDEX "ActivityCharge_paperState_idx" ON "ActivityCharge"("paperState");
