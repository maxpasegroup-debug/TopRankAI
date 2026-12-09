CREATE TABLE "BillingCheckout" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "product" TEXT NOT NULL, "amountPaise" INTEGER NOT NULL CHECK ("amountPaise" > 0),
  "credits" INTEGER NOT NULL CHECK ("credits" > 0), "schedule" JSONB,
  "providerId" TEXT, "planId" TEXT, "checkoutUrl" TEXT,
  "state" TEXT NOT NULL DEFAULT 'creating', "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "BillingCheckout_providerId_key" ON "BillingCheckout"("providerId");
CREATE INDEX "BillingCheckout_userId_createdAt_idx" ON "BillingCheckout"("userId","createdAt");
CREATE TABLE "BillingCharge" (
  "id" TEXT PRIMARY KEY, "checkoutId" TEXT NOT NULL REFERENCES "BillingCheckout"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "amountPaise" INTEGER NOT NULL CHECK ("amountPaise" > 0), "refundedPaise" INTEGER NOT NULL DEFAULT 0 CHECK ("refundedPaise" BETWEEN 0 AND "amountPaise"),
  "cycleEnd" TIMESTAMP(3), "paidAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "BillingCharge_checkoutId_paidAt_idx" ON "BillingCharge"("checkoutId","paidAt");
CREATE TABLE "PaidResource" (
  "kind" TEXT NOT NULL CHECK ("kind" IN ('MOCK','LESSON')), "resourceId" TEXT NOT NULL,
  PRIMARY KEY ("kind","resourceId")
);
