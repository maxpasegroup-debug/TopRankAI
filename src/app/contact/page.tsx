import { PageHeading } from "@/components/platform/PageHeading";
import Link from "next/link";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";

export const metadata = {
  title: "Contact",
  description: "How to reach the TopRank AI team for support, content corrections and privacy requests.",
};

const channels: { icon: IconName; title: string; body: string; action: string; href: string }[] = [
  {
    icon: "mail",
    title: "Product support",
    body: "Account access, exam selection, a paper that will not load, or anything that looks broken.",
    action: "support@toprank.ai",
    href: "mailto:support@toprank.ai?subject=TopRank%20support",
  },
  {
    icon: "edit",
    title: "Content corrections",
    body: "A question that is wrong, an explanation that needs work, or a syllabus topic that belongs elsewhere.",
    action: "content@toprank.ai",
    href: "mailto:content@toprank.ai?subject=Content%20correction",
  },
  {
    icon: "shield",
    title: "Privacy & account data",
    body: "Access, correction or deletion requests for your personal data.",
    action: "privacy@toprank.ai",
    href: "mailto:privacy@toprank.ai?subject=Privacy%20request",
  },
];

export default function ContactPage() {
  return <PublicShell className="tp-contact-page">
    <PageHeading eyebrow="WE’RE HERE TO HELP" title="A question?" accent="Let’s talk." description="From finding your way around to flagging a question that needs a second look, reach the right people here."/>
    <section className="grid gap-10 px-[var(--page-gutter)] py-12 lg:grid-cols-[.75fr_1.25fr] lg:gap-20 lg:py-16">
      <div><span className="tp-kicker text-brand">GET IN TOUCH</span><h2 className="mt-5 text-3xl font-semibold leading-tight tracking-[-.03em]">A little help.<br/>A clearer next step.</h2><p className="mt-5 max-w-[310px] text-sm leading-relaxed text-muted">Include your account email. For content corrections, add the exam and question code shown on your review screen.</p><Link className="tp-text-link mt-6" href="/#questions">Browse common questions <Icon name="arrow-right" size={17}/></Link></div>
      <div>{channels.map(channel=><article key={channel.title} className="grid grid-cols-[40px_1fr] gap-5 border-t border-line py-7"><Icon name={channel.icon} size={27} className="text-brand"/><div><h2 className="text-xl font-semibold tracking-[-.02em]">{channel.title}</h2><p className="mt-3 text-sm leading-relaxed text-muted">{channel.body}</p><a href={channel.href} className="tp-text-link mt-5 break-all">{channel.action}<Icon name="arrow-right" size={17} className="shrink-0"/></a></div></article>)}</div>
    </section>
    <section className="tp-contact-details grid gap-8 px-[var(--page-gutter)] py-12 md:grid-cols-3"><div><h3 className="text-sm font-bold">Registered entity</h3><p className="mt-3 text-sm leading-relaxed text-muted">TOP RANK AI PRIVATE LIMITED<br/>India</p></div><div><h3 className="text-sm font-bold">Support hours</h3><p className="mt-3 text-sm leading-relaxed text-muted">Mailboxes are reviewed on working days. Corrections affecting live questions receive priority.</p></div><div><h3 className="text-sm font-bold">Your account data</h3><p className="mt-3 text-sm leading-relaxed text-muted">Signed-in candidates can also raise requests from their account area.</p><div className="mt-4 flex gap-5"><Link className="tp-text-link" href="/privacy">Privacy notice</Link><Link className="tp-text-link" href="/terms">Terms of use</Link></div></div></section>
  </PublicShell>;
}
