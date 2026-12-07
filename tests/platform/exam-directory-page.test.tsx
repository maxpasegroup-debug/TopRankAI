import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ExamsPage from "@/app/exams/page";
import type { DirectoryExam, DirectoryFilters } from "@/shared/exam-directory";

const mocks = vi.hoisted(() => ({ getExamDirectory: vi.fn() }));
vi.mock("@/server/platform/exam-directory", () => ({ getExamDirectory: mocks.getExamDirectory }));
vi.mock("@/components/platform/PublicShell", () => ({
  PublicShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const examDefaults = { kind: "exam" as const, preparation: null, officialUrl: "https://upsc.gov.in", authority: "Union Public Service Commission" };
const exams: DirectoryExam[] = [
  { ...examDefaults, code: "NDA", name: "National Defence Academy and Naval Academy Examination", aliases: ["NDA", "NDA NA"], category: "defence", categoryName: "Defence & uniformed services", summary: "Mathematics and general ability for entry to the defence academies." },
  { ...examDefaults, code: "CDS", name: "Combined Defence Services Examination", category: "defence", categoryName: "Defence & uniformed services", summary: "Graduate entry to the armed forces officer academies." },
  { ...examDefaults, code: "UPSC_CSE", name: "UPSC Civil Services Examination", category: "civil-services-psc", categoryName: "Civil services & PSC", summary: "Preliminary and main examination for central civil services." },
  { ...examDefaults, code: "KERALA_PSC", name: "Kerala PSC examinations", kind: "family", state: "Kerala", category: "civil-services-psc", categoryName: "Civil services & PSC", authority: "Kerala Public Service Commission", officialUrl: "https://www.keralapsc.gov.in", summary: "Recruitment examinations for state public service posts." },
  { ...examDefaults, code: "SSC_CGL", name: "SSC Combined Graduate Level Examination", category: "central-recruitment", categoryName: "SSC & central recruitment", authority: "Staff Selection Commission", officialUrl: "https://ssc.gov.in", summary: "Graduate recruitment to central government departments." },
];

const directory = {
  exams,
  categories: [
    { slug: "civil-services-psc", name: "Civil services & PSC", count: 2 },
    { slug: "defence", name: "Defence & uniformed services", count: 2 },
    { slug: "central-recruitment", name: "SSC & central recruitment", count: 1 },
  ],
  states: ["Kerala"],
};

beforeEach(() => {
  mocks.getExamDirectory.mockReset();
  mocks.getExamDirectory.mockResolvedValue(directory);
});

async function renderDirectory(filters: DirectoryFilters) {
  return renderToStaticMarkup(await ExamsPage({ searchParams: Promise.resolve(filters) }));
}

function categoryNavigation(html: string, label: string) {
  const navigation = [...html.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/g)]
    .find(match => match[1].includes(`aria-label="${label}"`));
  expect(navigation, `${label} is present`).toBeDefined();
  return [...navigation![2].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(match => ({
    href: match[1].match(/href="([^"]+)"/)?.[1],
    labels: [...match[2].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map(span => span[1].replace(/&amp;/g, "&")),
  }));
}

describe("exam directory search page regression", () => {
  it("renders only the requested NDA exam and links its result to the NDA guide", async () => {
    const html = await renderDirectory({ q: "NDA" });
    const results = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(match => match[1]);

    expect(results).toHaveLength(1);
    expect(results[0]).toContain("National Defence Academy and Naval Academy Examination");
    expect(results[0]).not.toContain("Combined Defence Services Examination");
    expect(results[0]).not.toContain("Kerala PSC examinations");
    expect([...results[0].matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual(["/exams/nda", "/exams/nda"]);
    expect(html).toContain("1 entry matching “NDA”");
  });

  it.each(["Exam categories", "Mobile exam categories"])("keeps full catalogue counts in %s while showing one search result", async label => {
    const links = categoryNavigation(await renderDirectory({ q: "NDA" }), label);
    expect(links.map(link => link.labels)).toEqual([
      ["All pathways", "5"],
      ["Civil services & PSC", "2"],
      ["Defence & uniformed services", "2"],
      ["SSC & central recruitment", "1"],
    ]);
  });

  it.each(["Exam categories", "Mobile exam categories"])("clears prior search, state, mode and pagination when browsing %s", async label => {
    const html = await renderDirectory({ q: "NDA", state: "Kerala", category: "defence", mode: "preparation", page: "3" });
    const links = categoryNavigation(html, label);

    expect(links[0].href).toBe("/exams");
    expect(links.slice(1).map(link => {
      const destination = new URL(link.href!, "https://toprank.test");
      expect(destination.pathname).toBe("/exams");
      expect([...destination.searchParams.keys()]).toEqual(["category"]);
      return destination.searchParams.get("category");
    })).toEqual(["civil-services-psc", "defence", "central-recruitment"]);
  });

  it("submits only the visible exam query and state without retaining hidden category or practice filters", async () => {
    const html = await renderDirectory({ q: "NDA", state: "Kerala", category: "defence", mode: "preparation" });
    const form = html.match(/<form\b([^>]*)>([\s\S]*?)<\/form>/);

    expect(form).not.toBeNull();
    expect(form![1]).toContain('action="/exams#results"');
    expect(form![1]).toContain('method="get"');
    expect(form![1]).toContain('role="search"');
    expect([...form![2].matchAll(/<(?:input|select)\b[^>]*name="([^"]+)"/g)].map(match => match[1])).toEqual(["q", "state"]);
    expect(form![2]).not.toContain('type="hidden"');
    expect(form![2]).toContain('value="NDA"');
    expect(form![2]).toContain('value="Kerala" selected=""');
  });
});
