import { describe, expect, it } from "vitest";
import { requiresSelection, selectedPapers, validPaperCodes } from "@/shared/paper-choices";
import { directoryDefaultParts } from "@/server/platform/patterns";
import { restorePhone, internationalPhone } from "@/shared/registration-phone";
import { examPatterns } from "../../prisma/platform-seed/patterns";

describe("exam plan paper choices", () => {
  it.each(["AISSEE","UGC_NET","ICAR_AIEEA_PG","ICAR_AICE_PHD"])("requires exactly one valid choice for %s",code=>{
    const parts=directoryDefaultParts(code);
    expect(parts.length).toBeGreaterThan(1);
    expect(requiresSelection(code,parts)).toBe(true);
    expect(validPaperCodes(code,parts,{})).toBeNull();
    expect(validPaperCodes(code,parts,{partCodes:parts.slice(0,2).map(p=>p.code)})).toBeNull();
    for (const part of parts) {
      expect(validPaperCodes(code,parts,{partCodes:[part.code]})).toEqual([part.code]);
    }
  });
  it.each(["CUET","AIIMS_NORCET","JEE_MAIN","NIFT_ENTRANCE","NEW_EXAM"])("never supplies the first alternative for %s", code=>{
    const options=directoryDefaultParts(code);
    const parts=options.length?options:[{code:"A"},{code:"B"}];
    expect(selectedPapers(code,parts,{})).toEqual([]);
    expect(validPaperCodes(code,parts,{})).toBeNull();
    expect(validPaperCodes(code,parts,{partCodes:[]})).toBeNull();
    const chosen=parts[1].code;
    expect(validPaperCodes(code,parts,{partCodes:[chosen,chosen]})).toBeNull();
    expect(validPaperCodes(code,parts,{partCodes:[chosen]})).toEqual([chosen]);
  });
  it("keeps goal-only and compulsory exams available without an extra choice",()=>{
    expect(validPaperCodes("GOAL",[],{})).toEqual([]);
    expect(validPaperCodes("NEET",[{code:"CORE"}],{})).toEqual(["CORE"]);
    expect(validPaperCodes("SSC_CGL",examPatterns.SSC_CGL.parts,{})).toEqual(["TIER_1","TIER_2_PAPER_1"]);
  });
  it("keeps any chosen combination and reads existing single-paper selections", () => {
    const parts = examPatterns.JEE_MAIN.parts;
    expect(validPaperCodes("JEE_MAIN", parts, {partCodes:["PAPER_1", "PAPER_2B"]})).toEqual(["PAPER_1","PAPER_2B"]);
    expect(validPaperCodes("JEE_MAIN", parts, {partCode:"PAPER_2A"})).toEqual(["PAPER_2A"]);
    expect(validPaperCodes("JEE_MAIN", parts, {partCodes:[]})).toBeNull();
    expect(validPaperCodes("JEE_MAIN", parts, {partCodes:["OTHER"]})).toBeNull();
  });
  it("includes both compulsory papers and only the relevant additional SSC papers", () => {
    for (const exam of ["JEE_ADVANCED", "NDA", "UPSC_CSE", "IBPS_PO"]) {
      const parts = examPatterns[exam].parts;
      expect(validPaperCodes(exam, parts, {partCode:parts[0].code})).toEqual(parts.map(part => part.code));
    }
    expect(validPaperCodes("SSC_CGL", examPatterns.SSC_CGL.parts, {partCodes:["TIER_2_PAPER_2"]}))
      .toEqual(["TIER_1","TIER_2_PAPER_1","TIER_2_PAPER_2"]);
  });
  it("restores old phone drafts, preserves the country, and saves an international number", () => {
    expect(restorePhone("+44 7700 900123")).toEqual({country:"GB",number:"7700900123"});
    expect(internationalPhone("07700 900123","GB")).toBe("+447700900123");
    expect(internationalPhone("9876543210","IN")).toBe("+919876543210");
    expect(internationalPhone("1","IN")).toBeUndefined();
    expect(internationalPhone("","IN")).toBe("");
  });
});
