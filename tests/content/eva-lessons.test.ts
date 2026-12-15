import { beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationApiError } from "@/server/api/errors";
import { evaLessons } from "@/server/content/eva-lessons";

const db=vi.hoisted(()=>({lesson:{findMany:vi.fn()},contentSource:{findMany:vi.fn()}}));
const review=vi.hoisted(()=>vi.fn());
vi.mock("@/server/db",()=>({prisma:db}));
vi.mock("@/server/content/editorial",()=>({assertReviewedPublication:review}));

describe("EVA lesson references",()=>{
  beforeEach(()=>{
    vi.resetAllMocks();
    db.lesson.findMany.mockResolvedValue([{id:"a",title:"Ratios",body:{version:1,sourceNote:"Course editorial team",
      sections:[{kind:"EXAMPLE",title:"Mixing",text:"A ratio compares amounts in the same units."}]}}]);
    db.contentSource.findMany.mockResolvedValue([{entityId:"a",attribution:"Editorial team"}]);
  });
  it("grounds a reply in an opted-in reviewed lesson mapped to the learner’s exam",async()=>{
    const result=await evaLessons("exam-a","Explain ratios");
    expect(db.lesson.findMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({
      status:"PUBLISHED",chapter:expect.objectContaining({subject:expect.objectContaining({
        examSubjects:{some:{status:"PUBLISHED",active:true,examId:"exam-a",exam:{status:"PUBLISHED",active:true}}}
      })})
    })}));
    expect(review).toHaveBeenCalledWith(db,"LESSON","a");
    expect(result[0]).toMatchObject({title:"Ratios",attribution:"Editorial team",passages:["A ratio compares amounts in the same units."]});
  });
  it("omits a lesson after its source is excluded or its editorial review expires",async()=>{
    review.mockRejectedValue(new ValidationApiError());
    expect(await evaLessons("exam-a","Explain ratios")).toEqual([]);
    review.mockReset();
    db.contentSource.findMany.mockResolvedValue([]);
    expect(await evaLessons("exam-a","Explain ratios")).toEqual([]);
    expect(review).not.toHaveBeenCalled();
  });
});
