import { describe, expect, it } from "vitest";
import { walletAfterLogin } from "@/shared/wallet-handoff";
import { packs, standardBundles, trainingPlans } from "@/shared/training-wallet";

describe("student app to website checkout", () => {
  const intent = "wallet";
  const path = "/app/subscriptions";
  it("carries every supported bundle and period across login", () => {
    for (const plan of ["STANDARD_MONTHLY","PRO_MONTHLY"] as const) {
      for (const months of ["1","12"]) {
        for (const option of plan === "STANDARD_MONTHLY" ? standardBundles : [trainingPlans.PRO_MONTHLY]) {
          const credits = String(option.credits);
          expect(walletAfterLogin({intent,plan,credits,months})).toBe(path+"?plan="+plan+"&credits="+credits+"&months="+months);
        }
      }
    }
    for(const p of packs) expect(walletAfterLogin({intent,pack:String(p.credits)})).toBe(path+"?pack="+p.credits);
  });
  it("rejects arbitrary redirects, invalid or conflicting purchases and amounts", () => {
    expect(walletAfterLogin({next:"https://example.org"})).toBeUndefined();
    expect(walletAfterLogin({intent,redirectTo:"//example.org",amount:"1",checkout:"a"})).toBe(path);
    const plan = "PRO_MONTHLY";
    for (const params of [
      {plan,credits:"100",months:"12"}, {plan,credits:"750",months:["12"]},
      {plan,credits:"750",months:"1",pack:"200"}, {pack:"-1"},
      {plan:"STANDARD_MONTHLY",credits:"100&next=//example.org",months:"1"},
    ]) expect(walletAfterLogin({intent,...params})).toBe(path);
  });
});
