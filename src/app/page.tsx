import { examHref } from "@/shared/exam-directory";
import { PathwayHero } from "@/components/platform/PathwayHero";
import { ExamSymbol } from "@/components/platform/ExamIdentity";
import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { PublicShell, getViewer } from "@/components/platform/PublicShell";
import { HomeQuestions } from "@/components/platform/HomeQuestions";
import { getPlatformStats } from "@/server/platform/public";
import { getExamDirectory } from "@/server/platform/exam-directory";

export const dynamic = "force-dynamic";

const startingRoutes = [
  {
    title: "After Class 12",
    description:
      "Compare admission routes for law and university courses with higher-secondary recruitment.",
    exams: [
      ["CLAT UG", "clat"],
      ["CUET UG", "cuet"],
      ["SSC CHSL", "ssc_chsl"],
    ],
  },
  {
    title: "With a degree",
    description:
      "Explore officer roles in banking, graduate-level railway posts and management admissions.",
    exams: [
      ["IBPS PO", "ibps_po"],
      ["RRB NTPC", "rrb_ntpc"],
      ["CAT", "cat"],
    ],
  },
  {
    title: "With specialist qualifications",
    description:
      "Check the subject and training requirements for teaching, research and postgraduate engineering.",
    exams: [
      ["CTET", "ctet"],
      ["UGC NET", "ugc_net"],
      ["GATE", "gate"],
    ],
  },
];

const publicService = new Set([
  "civil-services-psc",
  "central-recruitment",
  "banking-insurance",
  "defence",
  "railways",
  "state-recruitment",
]);
const admissions = new Set([
  "school-entrance",
  "university-admissions",
  "engineering-technology",
  "medical-health",
  "state-entrance",
  "law",
  "design-architecture",
  "management",
]);
function collection(slug: string) {
  if (publicService.has(slug)) return "Public service & recruitment";
  if (admissions.has(slug)) return "College & university entrance";
  return "Professional & specialist routes";
}

const marqueeLeaders: Record<string, string> = {
  JEE_MAIN: "JEE Main",
  NEET: "NEET UG",
  KERALA_PSC: "Kerala PSC",
  NDA: "NDA & NA",
  UPSC_CSE: "UPSC CSE",
  SSC_CGL: "SSC CGL",
  IBPS_PO: "IBPS PO",
  CUET: "CUET UG",
  GATE: "GATE",
  CAT: "CAT",
  RRB_NTPC: "RRB NTPC",
  CLAT: "CLAT UG",
  JEE_ADVANCED: "JEE Advanced",
  CTET: "CTET",
  AFCAT: "AFCAT",
  SBI_PO: "SBI PO",
  TNPSC: "TNPSC",
  UGC_NET: "UGC NET",
  IIT_JAM: "IIT JAM",
  NEET_PG: "NEET PG",
  SSC_CHSL: "SSC CHSL",
  APPSC: "APPSC",
};

export default async function HomePage() {
  const [stats, directory, viewer] = await Promise.all([
    getPlatformStats(),
    getExamDirectory(),
    getViewer(),
  ]);
  const workspace = viewer && ["CANDIDATE", "STUDENT"].includes(viewer.role);
  const startHref = viewer?.requiresLegalConsent
    ? "/account/consent"
    : workspace
      ? "/app"
      : "/register";
  const startLabel = viewer?.requiresLegalConsent
    ? "Finish account setup"
    : workspace
      ? "Open workspace"
      : "Start preparing";
  const byCode = new Map(directory.exams.map((exam) => [exam.code, exam]));
  const marqueeExams = [
    ...Object.entries(marqueeLeaders)
      .filter(([code]) => byCode.has(code))
      .map(([code, label]) => ({ label, href: examHref(code) })),
    ...directory.exams
      .filter((exam) => !(exam.code in marqueeLeaders))
      .map((exam) => ({
        label: exam.preparation?.shortName ?? exam.name,
        href: examHref(exam.code),
      })),
  ];
  const groups = new Map<string, typeof directory.categories>();
  for (const category of directory.categories) {
    const title = collection(category.slug);
    const items = groups.get(title) ?? [];
    items.push(category);
    groups.set(title, items);
  }
  return (
    <PublicShell className="tp-home-next">
      <div className="tp-new-landing">
        <PathwayHero
          startHref={startHref}
          startLabel={startLabel}
          exams={marqueeExams}
          categoryCount={directory.categories.length}
        />
        <section
          className="qualification-route page-pad"
          aria-labelledby="journey-title"
        >
          <div className="route-intro" data-reveal>
            <span className="folio-label">From preparation to top rank</span>
            <h2 id="journey-title">Where are you starting from?</h2>
            <p>
              Use your qualification to discover the routes open to you. Each
              guide explains the papers and selection stages to check.
            </p>
          </div>
          <ol className="route-line">
            {startingRoutes.map((route) => (
              <li key={route.title}>
                <span className="route-pin" aria-hidden="true" />
                <h3>{route.title}</h3>
                <p>{route.description}</p>
                <nav aria-label={route.title + " guides"}>
                  {route.exams.map(([title, slug]) => (
                    <Link key={slug} href={"/exams/" + slug}>
                      {title}
                      <Icon name="arrow-right" size={13} />
                    </Link>
                  ))}
                </nav>
              </li>
            ))}
          </ol>
        </section>
        <section
          id="find-your-exam"
          className="family-index page-pad"
          aria-labelledby="index-title"
        >
          <div className="index-intro">
            <div>
              <span className="folio-label">Exam directory</span>
              <h2 id="index-title">Explore every category.</h2>
            </div>
            <Link className="tp-text-link" href="/exams">
              All {directory.exams.length} guides
              <Icon name="arrow-right" size={17} />
            </Link>
          </div>
          <div className="index-columns">
            {Array.from(groups, ([title, items]) => (
              <div key={title}>
                <h3>{title}</h3>
                <nav aria-label={title}>
                  {items.map((category) => (
                    <Link
                      key={category.slug}
                      href={"/exams?category=" + category.slug + "#results"}
                    >
                      <ExamSymbol category={category.slug} size={18} />
                      <span>{category.name}</span>
                      <small aria-label={category.count + " guides"}>
                        {category.count}
                      </small>
                    </Link>
                  ))}
                </nav>
              </div>
            ))}
          </div>
        </section>
        <div className="learning-totals page-pad">
          {[
            [stats.exams, "Preparation pathways"],
            [stats.topics, "Syllabus topics"],
            [stats.questions, "Reviewed questions"],
          ].map(([n, label]) => (
            <div key={label}>
              <strong>{n.toLocaleString("en-IN")}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <HomeQuestions />
        <div className="home-start page-pad">
          <h2>Ready for your first paper?</h2>
          <Link className="tp-btn" href={startHref}>
            {startLabel}
            <Icon name="arrow-right" size={17} />
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
