import Link from "next/link";
import { Icon } from "./Icon";

/** Discovery links use the existing catalogue search and do not select an exam. */
export function ExamSpotlight({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`tp-spotlights${compact ? " tp-spotlights-compact" : ""}`}>
      <Link href="/exams?q=PSC" className="tp-spotlight tp-spotlight-psc">
        <div className="tp-spotlight-top"><span className="tp-spotlight-icon"><Icon name="landmark" size={27} /></span><span>PUBLIC SERVICE</span><Icon name="arrow-right" size={20} /></div>
        <div><h3>PSC<span>.</span></h3><p>A purposeful path to public service.</p></div>
        <div className="tp-spotlight-bottom"><span>Explore PSC exams</span><span className="tp-spotlight-arrow"><Icon name="arrow-right" size={18} /></span></div>
      </Link>
      <Link href="/exams?q=NDA" className="tp-spotlight tp-spotlight-nda">
        <div className="tp-spotlight-top"><span className="tp-spotlight-icon"><Icon name="shield" size={27} /></span><span>DEFENCE SERVICES</span><Icon name="arrow-right" size={20} /></div>
        <div><h3>NDA<span>.</span></h3><p>Big ambitions. Everyday discipline.</p></div>
        <div className="tp-spotlight-bottom"><span>Explore NDA preparation</span><span className="tp-spotlight-arrow"><Icon name="arrow-right" size={18} /></span></div>
      </Link>
    </div>
  );
}
