import { DirectoryFlow } from "@/components/platform/DirectoryFlow";
import Link from "next/link";
import { ExamSymbol } from "@/components/platform/ExamIdentity";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { getExamDirectory } from "@/server/platform/exam-directory";
import { canonicalCategory, directoryHref, examHref, filterExamDirectory, type DirectoryFilters } from "@/shared/exam-directory";

export const dynamic = "force-dynamic";
export const metadata = { title: "Explore Indian exams", description: "Find national and state examinations, understand your options and discover available TopRank preparation." };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<DirectoryFilters> }) {
  const params = await searchParams;
  const filters = Object.fromEntries(Object.entries(params).filter(([,value]) => typeof value === "string")) as DirectoryFilters;
  const directory = await getExamDirectory();
  const result = filterExamDirectory(directory.exams, filters);
  const activeCategory = directory.categories.find(item => item.slug === canonicalCategory(filters.category ?? ""));
  const hasFilters = Boolean(filters.q || filters.category || filters.state || filters.mode);
  return <PublicShell className="tp-directory-page">
    <header className="tp-directory-intro px-[var(--page-gutter)] pt-10 pb-8 md:pt-16">
      <div className="directory-cover-copy">
        <div><span className="tp-section-label">Indian exam directory</span><h1 className="tp-editorial-title">Find your exam.</h1>
          <p>Search by exam name, recruiting body or state. Open a guide for subjects, selection stages and your preparation options.</p></div>
        <dl className="directory-totals"><div><dt>Exam guides</dt><dd>{directory.exams.length}</dd></div><div><dt>Categories</dt><dd>{directory.categories.length}</dd></div></dl>
      </div>
      <form action="/exams#results" method="get" role="search" className="tp-directory-search mt-8 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
        <label className="relative"><span className="tp-sr">Search exams</span><Icon name="search" className="absolute left-4 top-4 text-muted" size={20}/><input className="tp-input pl-12!" name="q" defaultValue={filters.q ?? ""} placeholder="Try NDA, Kerala PSC, banking or JEE"/></label>
        <label><span className="tp-sr">State or union territory</span><select name="state" className="tp-select" defaultValue={filters.state ?? ""}><option value="">All India & all states</option>{directory.states.map(state=><option key={state} value={state}>{state}</option>)}</select></label>
        <button className="tp-btn" type="submit">Find my exam <Icon name="arrow-right" size={18}/></button>
      </form>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"><span className="text-muted">Popular starting points</span><Link className="tp-directory-quick" href="/exams?category=civil-services-psc">PSC & civil services</Link><Link className="tp-directory-quick" href="/exams/nda">NDA</Link><Link className="tp-directory-quick" href="/exams?mode=preparation">Available practice</Link><Link className="tp-directory-quick" href="/exam-dates"><Icon name="calendar" size={15}/> Official exam dates</Link></div>
    </header>
    <DirectoryFlow key={JSON.stringify(filters)}>
      <aside>
        <details className="tp-directory-mobile-filter lg:hidden"><summary>Browse categories <Icon name="chevron-down" size={16}/></summary><nav aria-label="Mobile exam categories" className="py-3"><CategoryLinks directory={directory} filters={filters}/></nav></details>
        <nav className="tp-directory-rail hidden lg:block" aria-label="Exam categories" tabIndex={0}><h2 className="mb-4 text-xs font-bold uppercase tracking-[.12em] text-muted">Explore your interests</h2><CategoryLinks directory={directory} filters={filters}/></nav>
      </aside>
      <div className="min-w-0" id="results">
        <div className="tp-directory-result-head flex flex-wrap items-end justify-between gap-4 pb-5">
          <div><h2 className="text-2xl font-semibold tracking-tight">{filters.q ? "Results for “"+filters.q+"”" : activeCategory?.name ?? "Explore the directory"}</h2><p className="mt-2 text-xs text-muted">{result.total} {result.total === 1 ? "entry" : "entries"}{filters.q ? ' matching “'+filters.q+'”' : ""}{filters.state ? " · "+filters.state : ""}{filters.mode==="preparation" ? " · preparation available" : ""}</p></div>
          {hasFilters ? <Link className="tp-directory-quick" href="/exams">Clear filters <Icon name="x" size={14}/></Link> : null}
        </div>
        <div className="tp-directory-legend mb-2 flex flex-wrap items-center gap-3 text-xs text-muted"><span className="tp-availability" data-ready="true">Preparation available</span><span>Daily practice on TopRank</span><span className="tp-availability">Overview</span><span>Exam information only</span></div>
        {result.exams.length ? <div className="tp-directory-list">{result.exams.map(exam=><article key={exam.code} className="tp-directory-entry">
          <span className="tp-result-symbol"><ExamSymbol category={exam.category} size={27}/></span><div className="flex min-w-0 flex-col items-start"><div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[.08em] text-muted"><span>{exam.categoryName}</span>{exam.state ? <><span aria-hidden="true">·</span><span>{exam.state}</span></> : null}{exam.kind!=="exam" ? <span className="tp-directory-kind">{exam.kind==="family"?"Exam family":"Qualification"}</span> : null}</div>
          <h3 className="text-[clamp(21px,2vw,29px)] font-semibold leading-snug tracking-[-.025em]"><Link href={examHref(exam.code)}>{exam.preparation?.shortName ?? exam.name}</Link></h3>
          {exam.preparation?.shortName && exam.preparation.shortName!==exam.name ? <p className="mt-1 text-xs text-muted">{exam.name}</p> : null}
          <p className="mt-3 max-w-2xl text-[13px] leading-7 text-muted">{exam.summary}</p></div>
          <div className="flex items-center justify-between gap-4 md:flex-col md:items-start md:justify-center"><span className="tp-availability" data-ready={Boolean(exam.preparation)}>{exam.preparation?"Preparation available":"Overview"}</span><Link className="tp-text-link" href={examHref(exam.code)} aria-label={"Explore "+exam.name}>View exam guide <Icon name="arrow-right" size={18}/></Link></div>
        </article>)}</div> : <div className="tp-empty py-16"><Icon name="search" size={30}/><h3>No matching exams yet</h3><p>Try the exam name or abbreviation, or remove a filter to see more options.</p><Link className="tp-btn" href="/exams">Browse the directory</Link></div>}
        {result.pages>1 ? <nav className="mt-8 flex flex-wrap items-center justify-between gap-4" aria-label="Directory pages">{result.page>1?<Link className="tp-btn tp-btn-ghost" href={directoryHref(filters,{page:String(result.page-1)})}>← Previous</Link>:<span/>}<span className="text-xs text-muted">Page {result.page} of {result.pages}</span>{result.page<result.pages?<Link className="tp-btn tp-btn-ghost" href={directoryHref(filters,{page:String(result.page+1)})}>Next →</Link>:<span/>}</nav> : null}
        <p className="mt-9 border-t border-line pt-5 text-xs leading-6 text-muted">This growing directory includes individual exams, commission exam families and professional qualifications. Listing does not mean applications are open or TopRank preparation is available. Recruitment posts and admission tests change; check the relevant official notification before applying.</p>
      </div>
    </DirectoryFlow>
  </PublicShell>;
}
function CategoryLinks({directory,filters}:{directory:Awaited<ReturnType<typeof getExamDirectory>>;filters:DirectoryFilters}) {
  return <><Link className="tp-category-option" data-active={!filters.category} aria-current={!filters.category?"page":undefined} href="/exams"><span>All pathways</span><span>{directory.exams.length}</span></Link>{directory.categories.map(category=><Link key={category.slug} className="tp-category-option" data-active={canonicalCategory(filters.category??"")===category.slug} aria-current={canonicalCategory(filters.category??"")===category.slug?"page":undefined} href={directoryHref({category:category.slug})}><span>{category.name}</span><span>{category.count}</span></Link>)}</>;
}
