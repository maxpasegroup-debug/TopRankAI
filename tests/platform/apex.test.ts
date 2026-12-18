import { describe, expect, it } from "vitest";
import { apexReview, apexTopic, dueRecallTopics } from "@/server/platform/apex";

const paper = (topicBreakdown: unknown) => ({
  topicBreakdown, correctCount: 2, incorrectCount: 1, unansweredCount: 2, timeTakenSeconds: 90,
});
const missed = { correct: 1, incorrect: 1 };

describe("EVA Apex exam coaching", () => {
  it("leaves recommendations empty without recent evidence", () => {
    expect(apexReview([paper({ "Unmapped topic": missed })]).priorities).toEqual([]);
    expect(apexReview([])).toEqual({ newestFirst: [], priorities: [] });
    expect(apexReview([{ ...paper(null), correctCount: 0, incorrectCount: 0 }]).newestFirst)
      .toEqual([{ accuracy: null, skipped: 2, secondsPerAttempt: null }]);
  });

  it("uses only six papers and ranks repeated mistakes above a single bad result", () => {
    const review = apexReview([
      paper({ Algebra: missed, Geometry: { correct: 0, incorrect: 7 }, Reading: { correct: 0, incorrect: 0, unanswered: 9 } }),
      paper({ Algebra: { ...missed, unanswered: 1 }, Invalid: { incorrect: -1, correct: 1 } }),
      ...Array.from({ length: 4 }, () => paper({})),
      paper({ History: missed, Geometry: missed }),
    ]);
    expect(review.newestFirst).toHaveLength(6);
    expect(review.newestFirst[0]).toEqual({ accuracy: 67, skipped: 2, secondsPerAttempt: 30 });
    expect(review.priorities).toEqual([
      { title: "Algebra", missed: 2, papers: 2, skipped: 1, correct: 2 },
      { title: "Geometry", missed: 7, papers: 1, skipped: 0, correct: 0 },
    ]);
  });

  it("keeps recommendations within the official section and the first two batches", () => {
    const { priorities } = apexReview([paper({ Algebra: missed }), paper({ Algebra: missed })]);
    const allowed = ["Algebra", "Geometry"];
    expect(apexTopic(allowed, priorities, 0, "Geometry")).toBe("Algebra");
    expect(apexTopic(allowed, priorities, 1, "Geometry")).toBe("Geometry");
    expect(apexTopic(allowed, priorities, 1, "algebra")).toBeUndefined();
    expect(apexTopic(allowed, priorities, 2, "Geometry")).toBeUndefined();
    expect(apexTopic(["Reading"], priorities, 0, "Geometry")).toBeUndefined();
  });
});

it("limits due recall to matching sections and suppresses superseded checks",()=>{
  const due=dueRecallTopics([
    {concept:"A",title:"Geometry",dueDay:null},
    {concept:"A",title:"Geometry",dueDay:"2026-12-12"},
    {concept:"B",title:"Ratios",dueDay:"2026-12-13"},
    {concept:"C",title:"Vectors",dueDay:"2026-12-20"},
  ],"2026-12-18");
  expect(due).toEqual(["Ratios"]);
  expect(apexTopic(["Algebra","Ratios"],[],0,"Algebra",due)).toBe("Ratios");
  expect(apexTopic(["Algebra"],[],0,"Algebra",due)).toBe("Algebra");
  expect(apexTopic(["Science"],[],0,undefined,due)).toBeUndefined();
});
