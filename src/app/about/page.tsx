import { ChapterNav } from "@/components/platform/ChapterNav";
import { AudienceGuides } from "@/components/platform/AudienceGuides";
import Link from "next/link";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";

export const metadata = {
  title: "About TopRank AI",
  description: "Meet TopRank AI: our purpose, mission and vision for clearer exam preparation, meaningful practice and progress you can understand.",
};

const method: { icon: IconName; title: string; body: string }[] = [
  { icon: "compass", title: "Find your direction", body: "Explore your exam, understand the syllabus and choose a preparation level that fits you." },
  { icon: "pen", title: "Build your practice", body: "Make time for a daily paper. Practise answering questions with the focus of a timed sitting." },
  { icon: "chart", title: "Understand your result", body: "Review your marks, accuracy and answers to see what is working and what needs attention." },
  { icon: "book", title: "Return with a plan", body: "Revisit mistakes, study the relevant topics and turn each attempt into a useful next step." },
];

const commitments: { icon: IconName; title: string; body: string }[] = [
  { icon: "target", title: "Progress that means something", body: "Your progress comes from the work you complete: papers attempted, answers reviewed and syllabus topics studied." },
  { icon: "shield", title: "Clarity in every score", body: "Your marks are calculated from the answer key and marking rules. AI can help interpret your results; it does not decide your objective score." },
  { icon: "calendar", title: "Room for your real life", body: "Choose your exams, preparation level and daily study time. Adjust them as your routine and confidence change." },
  { icon: "layers", title: "Context behind the content", body: "Reviewed questions, explanations and syllabus sources help you understand what you are learning. Our support channels give you a way to flag a correction." },
];

export default function AboutPage() {
  return (
    <PublicShell className="tp-about-story-page">
      <section className="tp-about-hero" aria-labelledby="about-title">
        <div className="tp-about-hero-copy">
          <span className="tp-about-eyebrow"><span /> ABOUT TOPRANK AI</span>
          <h1 id="about-title">Ambition deserves<br /><span>a clear way forward.</span></h1>
          <p className="tp-about-intro">We bring structure to the work behind your next exam — so you can spend less time figuring out where to begin, and more time preparing.</p>
          <p className="tp-about-hero-note">A first attempt. A fresh start. The next step in your career. Your goal is personal. Your preparation should make room for it.</p>
          <div className="tp-about-hero-actions">
            <Link className="tp-btn tp-btn-primary" href="/exams">Explore your exam <Icon name="arrow-right" size={18} /></Link>
            <a className="tp-text-link" href="#our-purpose">What we stand for <Icon name="chevron-down" size={17} /></a>
          </div>
          <div className="tp-about-identity"><span className="tp-about-identity-mark" aria-hidden="true"><Icon name="cap" size={21} /></span><div><strong>TOP RANK AI PRIVATE LIMITED</strong><span>Built around the learner. Focused on preparation.</span></div></div>
        </div>
        <figure className="about-frontispiece"><img data-illustration data-scroll-art draggable={false} src="/brand/editorial/about.webp" width="600" height="420" alt="" /></figure>
      </section>

      <ChapterNav label="About TopRank" chapters={[{id:"our-purpose",label:"Mission & vision"},{id:"our-method",label:"Study method"},{id:"our-commitments",label:"Commitments"},{id:"our-company",label:"The company"}]} />
      <section id="our-purpose" className="tp-about-purpose" aria-labelledby="purpose-title">
        <div className="tp-about-section-heading" data-reveal>
          <div><span className="tp-about-eyebrow">OUR PURPOSE</span><h2 id="purpose-title">Make preparation<br />feel more possible.</h2></div>
          <p>A large syllabus can feel overwhelming. TopRank brings the pieces together: your exam, a daily practice routine, focused revision and a record of your progress. Each part helps you answer one useful question: <strong>what should I work on next?</strong></p>
        </div>
        <div className="tp-about-purpose-grid">
          <article className="tp-about-mission" data-reveal>
            <div className="tp-about-principle-top"><span>01 / OUR MISSION</span><Icon name="compass" size={30} /></div>
            <h3>Give every learner<br />a clear next step.</h3>
            <p>Our mission is to make exam preparation easier to navigate through a structured syllabus, purposeful practice and feedback that learners can act on.</p>
            <div className="tp-about-principle-foot"><span>Clarity</span><span>Consistency</span><span>Confidence</span></div>
          </article>
          <article className="tp-about-vision" data-reveal data-reveal-delay="0.08">
            <div className="tp-about-principle-top"><span>02 / OUR VISION</span><Icon name="flag" size={30} /></div>
            <h3>A fairer starting<br />point for ambition.</h3>
            <p>We want learners at every stage of life to feel equipped to pursue their goals, with a preparation routine they can understand, adapt and sustain.</p>
            <div className="tp-about-principle-foot"><span>Your pace</span><span>Your direction</span><span>Your possibility</span></div>
          </article>
        </div>
      </section>

      <section id="our-method" className="tp-about-method about-route" aria-labelledby="method-title">
        <div className="tp-about-method-heading" data-reveal><div><span className="tp-about-eyebrow">PURPOSE, PUT INTO PRACTICE</span><h2 id="method-title">One connected preparation routine.</h2></div><Link className="tp-text-link" href="/how-it-works">See how TopRank works <Icon name="arrow-right" size={18} /></Link></div>
        <div className="about-route-steps"><span className="about-route-ink" data-reading-line aria-hidden="true"/><ol>
          {method.map((step, index) => <li key={step.title} data-reveal data-reveal-delay={index * 0.05}>
            <div className="tp-about-method-marker"><span className="tp-about-method-icon"><Icon name={step.icon} size={25} /></span><span className="tp-about-method-number">0{index + 1}</span></div>
            <h3>{step.title}</h3><p>{step.body}</p>
          </li>)}
        </ol></div>
      </section>

      <section id="our-commitments" className="tp-about-commitments" aria-labelledby="commitments-title">
        <div className="tp-about-commitment-intro" data-reveal>
          <span className="tp-about-eyebrow">WHAT YOU CAN EXPECT</span>
          <h2 id="commitments-title">Useful support.<br /><span>Honest progress.</span></h2>
          <p>Technology has a place in preparation when it helps you learn, makes your next step clearer and respects the effort you put in.</p>
          <Link className="tp-text-link" href="/contact">Share a suggestion <Icon name="arrow-right" size={18} /></Link>
        </div>
        <div className="tp-about-commitment-list">{commitments.map((item) => <article key={item.title} data-reveal><span className="tp-about-commitment-icon"><Icon name={item.icon} size={23} /></span><div><h3>{item.title}</h3><p>{item.body}</p></div></article>)}</div>
      </section>

      <div className="about-pathways"><AudienceGuides /></div>
      <section id="our-company" className="tp-about-company" aria-labelledby="company-title">
        <div className="tp-about-company-copy"><span className="tp-about-eyebrow">THE COMPANY BEHIND THE PLATFORM</span><h2 id="company-title">TOP RANK AI<br />PRIVATE LIMITED</h2><p>We build TopRank AI around a simple commitment: help learners turn a long-term exam goal into focused work they can do today.</p><div className="tp-about-company-links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms of use</Link><Link href="/contact">Contact & support <Icon name="arrow-right" size={16} /></Link></div></div>
        <div className="tp-about-next"><span className="tp-about-next-icon"><Icon name="compass" size={29} /></span><h3>Your next chapter<br />starts with a direction.</h3><p>Explore the exams, understand your options and find your starting point.</p><Link className="tp-btn tp-btn-primary" href="/exams">Find your exam <Icon name="arrow-right" size={18} /></Link></div>
      </section>
      <p id="illustration-credits" className="illustration-credits">Learner illustrations by <a href="https://undraw.co/" target="_blank" rel="noreferrer">unDraw</a> and <a href="https://storyset.com/" target="_blank" rel="noreferrer">Storyset</a>. <a href="/brand/aspirants/CREDITS.txt">View artwork sources</a></p>
    </PublicShell>
  );
}
