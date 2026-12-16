import { describe, it, expect } from "vitest";
import { membershipQuote, standardBundles } from "@/shared/training-wallet";
import { walletPurchase } from "@/shared/wallet-purchase";
import { featureObject } from "@/server/platform/training-wallet";
import { supportAnswer } from "@/shared/eva-support";
import { vi } from "vitest";

vi.mock("@/server/db",()=>({prisma:{}}));
describe("EVA membership catalogue", () => {
  it("shows the referenced annual equivalent and bills the exact discounted total", () => {
    const display = [1375,3666,6966,13800,34383];
    standardBundles.forEach((bundle,index) => {
      const quote = membershipQuote("STANDARD_MONTHLY",bundle.credits,12);
      expect(quote.rupees).toBe(bundle.rupees*10);
      expect(Math.ceil(quote.rupees/12)).toBe(display[index]);
      expect(quote.credits).toBe(bundle.credits);
    });
    expect(membershipQuote("PRO_MONTHLY",750,12).rupees).toBe(149990);
    expect(walletPurchase.safeParse({kind:"plan",plan:"PRO_MONTHLY",credits:3000,id:crypto.randomUUID()}).success).toBe(false);
  });
  it("refreshes a January 31 allowance on February's last day and keeps the next debit", () => {
    vi.useFakeTimers();
    try {
      const initial = {annualAnchor:"2028-01-31T12:00:00Z",annualPeriod:0,monthlyCredits:3,monthlyAllowance:750,extraCredits:50};
      vi.setSystemTime(new Date("2028-02-29T11:59:00Z"));
      expect(featureObject(initial).monthlyCredits).toBe(3);
      vi.setSystemTime(new Date("2028-02-29T12:00:00Z"));
      const fresh=featureObject(initial);
      expect(fresh).toMatchObject({annualPeriod:1,monthlyCredits:750,extraCredits:50});
      expect(featureObject({...fresh,monthlyCredits:749}).monthlyCredits).toBe(749);
    } finally {vi.useRealTimers();}
  });
  it("greets learners and routes unknown questions to the team", () => {
    expect(supportAnswer("Hey EVA!")).toContain("Hello");
    expect(supportAnswer("This invoice looks odd")).toContain("TopRank team");
    expect(supportAnswer("How do credits work?")).toContain("AI Wallet");
  });
});
