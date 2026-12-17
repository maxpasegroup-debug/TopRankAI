import { expect, it } from "vitest";
import { activityBuckets } from "@/shared/report-periods";

function dates(n: number) {
  return Array.from({ length:n }, (_,i) => ({
    label: new Date(Date.UTC(2026,11,30+i)).toISOString().slice(0,10), value:i+1,
  }));
}
it("keeps daily totals, including partial weeks and months across the new year", () => {
  expect(activityBuckets(dates(30)).rows).toHaveLength(30);
  expect(activityBuckets(dates(90)).rows[0].value).toBe(15);
  expect(activityBuckets(dates(180)).rows[0].value).toBe(3);
  for (const n of [1,2,7,14,30,60,90,180,365]) {
    const {rows} = activityBuckets(dates(n));
    expect(rows.reduce((sum,p)=>sum+p.value,0)).toBe(n*(n+1)/2);
  }
});
