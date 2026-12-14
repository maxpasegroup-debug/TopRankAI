import { directoryRecords } from "@/data/exam-directory";
import { canonicalCategory, canonicalExamCode } from "@/shared/exam-directory";
import { topics, type IntroQuestion } from "./intro-questions";

type Topic = keyof typeof topics;
type Mix = readonly [Topic, Topic, ...Topic[]];
const quantitative = ["Quantitative aptitude", "Reasoning", "Reading and language"] as const;
const engineering = ["Physics", "Chemistry", "Mathematics"] as const;
const sciences = ["Physics", "Chemistry", "Biology"] as const;
const law = ["Legal reasoning", "Reading and language", "Reasoning"] as const;
const teaching = ["Pedagogy", "Reading and language"] as const;
const medical = ["Human anatomy", "Biology", "Data interpretation"] as const;

const categories: Record<string, Mix> = {
  "civil-services-psc": ["Civics", "Earth science", "Data interpretation"],
  "central-recruitment": quantitative, "defence": quantitative,
  "banking-insurance": ["Reasoning", "Quantitative aptitude", "Data interpretation"],
  "railways": ["Reasoning", "Quantitative aptitude", "Physics"],
  "engineering-technology": engineering, "medical-health": medical, management: quantitative,
  law, "design-architecture": ["Design and space", "Reasoning"],
  "teaching-research": teaching, "university-admissions": quantitative, "state-entrance": engineering,
  agriculture: ["Agricultural science", "Data interpretation", "Biology"],
  hospitality: ["Hospitality", "Reading and language", "Quantitative aptitude"],
  professional: ["Accounting", "Data interpretation"],
  "school-entrance": ["School arithmetic", "Reading and language", "Reasoning"],
  "state-recruitment": ["Civics", "Reasoning", "Quantitative aptitude"],
};

const specialisations: [string, Mix][] = [
  ["NEET AIIMS_NURSING IISER_IAT NEST", sciences],
  ["AIIMS_NORCET RRB_PARAMEDICAL", ["Nursing fundamentals", "Human anatomy"]],
  ["GPAT", ["Pharmacy", "Chemistry"]],
  ["NEET_MDS", ["Dental science", "Human anatomy"]],
  ["KERALA_PSC", ["Kerala geography", "Civics", "Quantitative aptitude"]],
  ["UPSC_ESE GATE SSC_JE RRB_JE AP_ECET DCET AP_PGECET CEETA_PG", ["Mathematics", "Physics", "Data interpretation"]],
  ["UPSC_IES_ISS ISI_ADMISSION", ["Mathematics", "Data interpretation"]],
  ["UPSC_GEO_SCIENTIST", ["Earth science", "Physics", "Chemistry"]],
  ["UPSC_IFOS", ["Biology", "Earth science", "Civics"]],
  ["UPSC_EPFO", ["Accounting", "Civics", "Quantitative aptitude"]],
  ["NDA NAVY_AGNIVEER_SSR IMU_CET", ["Mathematics", "Physics", "Reading and language"]],
  ["SSC_JHT SSC_STENOGRAPHER", ["Reading and language", "Reasoning"]],
  ["AP_EDCET MAH_BED_CET NCET", teaching],
  ["CSIR_UGC_NET UGC_NET TIFR_GS IIT_JAM", ["Data interpretation", "Mathematics", "Reasoning"]],
  ["AP_LAWCET MAH_LLB_3 MAH_LLB_5 KLEE JUDICIAL_SERVICES", law],
  ["AP_ICET KARNATAKA_PGCET KMAT_KERALA MAH_MBA_CET TANCET", quantitative],
  ["AP_PGCET CUET_PG", ["Data interpretation", "Reasoning"]],
  ["NIMCET MAH_MCA_CET", ["Mathematics", "Reasoning", "Reading and language"]],
  ["MAH_BHMCT_CET", categories.hospitality],
  ["CSEET CS_EXECUTIVE CS_PROFESSIONAL", ["Legal reasoning", "Accounting"]],
  ["NABARD_GRADE_A", ["Agricultural science", "Data interpretation", "Reasoning"]],
];
const profiles = new Map(specialisations.flatMap(([codes, mix]) => codes.split(" ").map(code => [code, mix] as const)));
const directory = new Map(directoryRecords.map(record => [record.code, record.category]));
export const introMinutes = 10;

export function introQuestions(code: string, category?: string): IntroQuestion[] {
  const canonical = canonicalExamCode(code);
  const mix = profiles.get(canonical) ?? categories[directory.get(canonical) ?? canonicalCategory(category ?? "")];
  if (!mix) return [];
  // Interleave the subjects so the six-question sample covers each selected topic.
  return Array.from({ length: 6 }, (_, index) => {
    const subject = mix[index % mix.length];
    return { subject, ...topics[subject][Math.floor(index / mix.length)] };
  });
}
