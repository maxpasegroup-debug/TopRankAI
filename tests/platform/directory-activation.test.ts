import { expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
vi.mock("@/server/db",()=>({prisma:{}}));
import {activateDirectoryDream} from "@/server/platform/directory-training";

it.each(["AISSEE","ICAR_AICE_PHD","ICAR_AIEEA_PG","UGC_NET","AIIMS_NORCET","CUET"])("rejects a %s goal without an explicit selection before making any writes",async code=>{
  const tx={exam:{upsert:vi.fn()}};
  await expect(activateDirectoryDream(tx as unknown as Prisma.TransactionClient,"learner",code,{
    level:"INTERMEDIATE",date:new Date("2027-04-25"),count:1,start:480,gap:45,minutes:30,
  })).rejects.toThrow("Choose valid papers");
  expect(tx.exam.upsert).not.toHaveBeenCalled();
});

it("restores a learner's archived catalogue identity as a private practice track",async()=>{
  const tx={exam:{upsert:vi.fn().mockResolvedValue({id:"psc",active:false}),update:vi.fn()},
    subject:{upsert:vi.fn().mockResolvedValue({id:"reasoning"})},examSubject:{upsert:vi.fn()},
    examConfiguration:{findUnique:vi.fn().mockResolvedValue({sections:{}}),upsert:vi.fn()},candidateExamTarget:{upsert:vi.fn(),updateMany:vi.fn()}};
  await activateDirectoryDream(tx as unknown as Prisma.TransactionClient,"learner","KERALA_PSC",{level:"INTERMEDIATE",date:new Date("2027-04-25T00:00:00Z"),count:2,start:810,gap:20,minutes:30});
  expect(tx.exam.update).toHaveBeenCalledWith({where:{id:"psc"},data:{active:true,status:"DRAFT"}});
  expect(tx.examConfiguration.upsert.mock.calls[0][0].update.sections.parts[0].code).toBe("DEGREE_PRELIM");
  expect(tx.candidateExamTarget.upsert.mock.calls[0][0].create).toMatchObject({examId:"psc",userId:"learner",targetYear:2027,targetExamDate:new Date("2027-04-25T00:00:00Z"),dailyStartMinutes:810,paperGapMinutes:20});
});
