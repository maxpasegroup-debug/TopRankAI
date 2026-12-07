import Link from "next/link";
import { ExamCard } from "@/components/platform/ExamCard";
import { Icon } from "@/components/platform/Icon";
import { PageHeading } from "@/components/platform/PageHeading";
import { PublicShell } from "@/components/platform/PublicShell";
import { getPublicCatalogue } from "@/server/platform/public";

export const dynamic = "force-dynamic";
export const metadata = { title: "Exam catalogue", description: "Find your exam, explore the syllabus and choose your preparation pathway." };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const catalogue = await getPublicCatalogue();
  const query = (q ?? "").trim().toLowerCase();
  const filtered = catalogue.exams.filter((exam) => {
    const matchesCategory = !category || exam.categorySlug === category;
    const matchesQuery = !query || `${exam.name} ${exam.code} ${exam.subjectNames.join(" ")}`.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });
  return <PublicShell className="tp-catalogue-page">
    <PageHeading eyebrow="FIND YOUR DIRECTION" title="Your ambition." accent="Your exam." description="Explore the syllabus, understand the paper and find a preparation path that fits your goal.">
      <div className="mt-7 flex flex-wrap gap-5 text-sm font-semibold"><Link className="tp-text-link" href="/exams?q=PSC"><Icon name="landmark" size={20} /> PSC preparation ↗</Link><Link className="tp-text-link" href="/exams?q=NDA"><Icon name="shield" size={20} /> NDA preparation ↗</Link></div>
    </PageHeading>
    <section className="grid gap-8 px-[var(--page-gutter)] py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12 lg:py-14">
      <aside className="tp-catalogue-filters min-w-0">
        <h2 className="mb-4 text-xs font-bold uppercase tracking-[.14em] text-muted">Explore by category</h2>
        <nav className="flex flex-nowrap gap-2 overflow-x-auto pb-2 lg:flex-col lg:flex-wrap lg:gap-1 lg:overflow-visible lg:pb-0" aria-label="Exam categories">
          <Link className="tp-category-option" data-active={!category} href="/exams"><span>All exams</span><span>{catalogue.exams.length}</span></Link>
          {catalogue.categories.map(item=><Link className="tp-category-option" data-active={category===item.slug} href={`/exams?category=${item.slug}`} key={item.slug}><span>{item.name}</span><span>{item.count}</span></Link>)}
        </nav>
        <p className="mt-7 hidden text-xs leading-relaxed text-muted lg:block">Patterns can change. Always check the latest bulletin on your exam’s official website.</p>
      </aside>
      <div className="min-w-0">
        <form method="get" className="tp-catalogue-search flex flex-wrap gap-3 pb-6" role="search">
          <label className="relative min-w-0 flex-1 basis-full sm:basis-0"><span className="tp-sr">Search exams</span><Icon name="search" size={20} className="absolute left-4 top-3.5 text-muted" /><input className="tp-input pl-12" name="q" defaultValue={q??""} placeholder="Search exams or subjects" /></label>
          {category ? <input type="hidden" name="category" value={category}/> : null}
          <button className="tp-btn" type="submit">Search</button>
          {q || category ? <Link className="tp-btn tp-btn-ghost" href="/exams">Clear</Link>:null}
        </form>
        <div className="mb-4 flex items-center justify-between gap-4 text-xs text-muted"><span>{filtered.length} {filtered.length===1?"exam":"exams"} to explore</span><span>Choose your next chapter</span></div>
        <div className="tp-catalogue-rows">
          {filtered.length ? filtered.map(exam=><ExamCard exam={exam} key={exam.code}/>) : <div className="tp-empty"><Icon name="search" size={32}/><h3>No exam matched that search</h3><p>Try another subject or browse all the available pathways.</p><Link className="tp-btn tp-btn-soft" href="/exams">Reset filters</Link></div>}
        </div>
      </div>
    </section>
    <p className="px-[var(--page-gutter)] pb-12 text-xs leading-relaxed text-muted">Exam names, syllabi and marking notes are curated from official information. Dates are shown when a verified source is recorded.</p>
  </PublicShell>;
}
