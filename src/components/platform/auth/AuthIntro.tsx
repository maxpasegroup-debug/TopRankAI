import Link from "next/link";
import { Icon } from "../Icon";

export function AuthIntro({ admin = false }: { admin?: boolean }) {
  return (
    <aside className="tp-auth-intro hidden min-[641px]:flex flex-col justify-center px-8 py-12 lg:px-[7vw] lg:py-20">
      <span className="tp-eyebrow">{admin ? "TopRank administration" : "A little closer, every day"}</span>
      <h2>{admin ? <>Great preparation.<br /><span>Thoughtfully managed.</span></> : <>Your ambition.<br />Your pace.<br /><span>Your next chapter.</span></>}</h2>
      <p>{admin ? "Your workspace for the people, papers and pathways that keep TopRank moving forward." : "A clear plan, focused practice and progress you can see. Everything you need to make today’s effort count."}</p>
      {!admin ? <div className="tp-auth-focus"><Link href="/exams?category=civil-services-psc"><Icon name="landmark" size={19} /> PSC <Icon name="arrow-right" size={14} /></Link><Link href="/exams/nda"><Icon name="shield" size={19} /> NDA <Icon name="arrow-right" size={14} /></Link></div> : null}
      <ol className="tp-auth-journey mt-12 space-y-5" aria-label={admin ? "Administration priorities" : "Your preparation journey"}>
        {(admin ? ["Care for your learners", "Keep content reliable", "Support steady progress"] : ["Find your exam", "Build a daily rhythm", "See your effort add up"]).map((step,index)=><li key={step} className="flex items-center gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/30 text-xs">0{index+1}</span><span className="text-sm">{step}</span></li>)}
      </ol>
      <div className="tp-auth-note">{admin ? "Manage with care. Build with purpose." : "Prepare. Practise. Progress. With TopRank AI."}</div>
    </aside>
  );
}
