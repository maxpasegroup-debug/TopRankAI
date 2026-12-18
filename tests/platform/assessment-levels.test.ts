import { describe, expect, it } from "vitest";
import { levels, answerIndex, selectedOption, unanswered, tiers } from "@/shared/assessment-levels";
import { dailyPaperCost, insufficientCredits, loginBonus } from "@/shared/activity-prices";
import { defaultPolicy } from "@/shared/discovery";
import { recommend, skillsRound } from "@/server/platform/discovery-rules";

describe("A single assessment and profile",()=>{
  it("uses existing answers and only asks for new information on upgrade",()=>{
    const basic=unanswered("free",true);
    expect(basic).toHaveLength(5);
    const saved={position:0,answers:Object.fromEntries(basic.map(k=>[k,"saved"]))};
    expect(unanswered("standard",true,saved)).toHaveLength(9);
    expect(unanswered("free",true,saved)).toEqual([]);
    expect(unanswered("pro",false,{answers:{attempt:"First attempt",confidence:"Confident"},position:0})).toEqual(["support","motivation"]);
    expect(unanswered("standard",false)).toEqual([]);
  });
  it("rejects blank, skipped and out-of-range choices and resumes at the first hole",()=>{
    for(const value of [null,undefined,""," ","-1","1.0","4","skip"]) expect(selectedOption(value,4)).toBeNull();
    expect(selectedOption("0",4)).toBe(0);
    expect(answerIndex([1,0,-1,2])).toBe(2);
    expect(answerIndex([0,1])).toBe(2);
  });
  it("provides eight valid skills questions and separates academic scoring",()=>{
    for(const tier of tiers) for(let n=0;n<40;n++){
      const items=skillsRound(n,tier,n%2===0);
      expect(items).toHaveLength(8);
      for(const item of items){
        expect(new Set(item.options).size).toBe(4);
        expect(item.options[item.key]).toBeTruthy();
      }
    }
    expect(tiers.map(t=>levels[t].questions)).toEqual([10,30,50]);
    expect(tiers.map(t=>levels[t].days)).toEqual([90,30,15]);
    expect(recommend({tier:"free",today:"2026-01-01",history:[{day:"2026-01-01",activity:"initial"}],other:false,papers:[],rules:defaultPolicy}).day).toBe("2026-04-01");
  });
  it("prices the whole paper and caps free-account quotes at the welcome grant",()=>{
    expect(loginBonus).toBe(10);
    const sizes=[10,25,50,100,180];
    expect(sizes.map(n=>dailyPaperCost(n,false))).toEqual([3,3,6,10,10]);
    expect(sizes.map(n=>dailyPaperCost(n,true))).toEqual([3,3,6,10,15]);
    expect(insufficientCredits(0,1)).toMatch(/out of credits.*Choose a plan/);
    expect(insufficientCredits(0,10,true)).toMatch(/Top up/);
  });
});
