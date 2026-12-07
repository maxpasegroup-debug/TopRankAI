import Link from "next/link";
import { Icon } from "../Icon";

export function AuthIntro({ admin = false }: { admin?: boolean }) {
  return (
    <aside className="tp-auth-intro">
      <span className="tp-eyebrow">{admin ? "TopRank administration" : "A little closer, every day"}</span>
      <h2>{admin ? <>Great preparation.<br /><span>Thoughtfully managed.</span></> : <>Your ambition.<br />Your pace.<br /><span>Your next chapter.</span></>}</h2>
      <p>{admin ? "Your workspace for the people, papers and pathways that keep TopRank moving forward." : "A clear plan, focused practice and progress you can see. Everything you need to make today’s effort count."}</p>
      {!admin ? <div className="tp-auth-focus"><Link href="/exams?q=PSC"><Icon name="landmark" size={19} /> PSC <Icon name="arrow-right" size={14} /></Link><Link href="/exams?q=NDA"><Icon name="shield" size={19} /> NDA <Icon name="arrow-right" size={14} /></Link></div> : null}
      <div className="tp-auth-note">{admin ? "Manage with care. Build with purpose." : "Prepare. Practise. Progress. With TopRank AI."}</div>
    </aside>
  );
}
