import { describe, expect, it } from "vitest";
import { validPaperCodes } from "@/shared/paper-choices";
import { restorePhone, internationalPhone } from "@/shared/registration-phone";
import { examPatterns } from "../../prisma/platform-seed/patterns";

describe("exam plan paper choices", () => {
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
