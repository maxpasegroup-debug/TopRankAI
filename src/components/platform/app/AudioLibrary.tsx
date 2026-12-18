import {audioCategories,recordingCategory} from "@/shared/audio-categories";
import {quests} from "@/shared/audio-quests";
import {QuestCover} from "./QuestCover";
import styles from "./quests.module.css";
import Link from "next/link";
import { Icon } from "../Icon";
import { StudyAudioPlayer } from "./StudyAudioPlayer";

export function AudioLibraryBanner({ pro, empty, inside = false, upgrade }: { upgrade?: React.ReactNode; pro: boolean; empty: boolean; inside?: boolean }) {
  const Title = inside ? "h1" : "h2";
  return <div className="audio-banner-wrap">
    <section className="audio-pass-banner" aria-label="Brain Audio Library">
      <div className="audio-banner-intro">
        <span className="audio-emblem" aria-hidden="true"><Icon name="headphones" size={38}/></span>
        <div><Title>Brain Audio Library</Title><p>Guided audio training to build focus, memory, speed and exam mindset.</p></div>
      </div>
      <div className="audio-banner-art" aria-hidden="true">
        <div className="audio-waveform">
          {[4, 10, 7, 23, 42, 16, 6, 32, 54, 24, 11, 6, 27, 44, 14, 6, 18, 36, 12, 4].map((height, i) =>
            <i key={i} style={{ height: height + "%" }} />
          )}
        </div>
        <div className="headphone-drawing">
          <span className="headphone-plinth"/>
          <span className="headphone-band"/>
          <span className="headphone-cup headphone-cup-left"/>
          <span className="headphone-cup headphone-cup-right"/>
        </div>
      </div>
      <div className="audio-banner-offer">
        <strong><Icon name="crown" size={20} />Exclusive to Pro</strong>
        <p>Listening included</p>
        {!pro ? <>{empty && <span className="audio-valid">Recordings coming soon</span>}{upgrade}</>
          : !inside && <Link className="audio-cta" href="/app/brain?view=audio">Open Audio Library <Icon name="arrow-right" size={16}/></Link>}
      </div>
    </section>
  </div>;
}

type Track = { seconds?:number; id: string; title: string; topic: string; language: string; thumbnailUrl: string | null; sessions?: {position:number; completedAt:Date|null; lastPlayedAt:Date}[] };
export function AudioLibrary({ tracks, category, language, playing }: { tracks:Track[];category?:string;language?:string;playing?:string }) {
  const selected=audioCategories.find(c=>c[0]===category);
  const base="/app/brain?view=audio";
  const group=tracks.filter(t=>recordingCategory(t.topic)===category);
  const languages=[...new Set(group.map(t=>t.language))].sort();
  const lang=languages.find(l=>l===language);
  function player(t:Track){
    const last=t.sessions?.[0];
    return <div key={t.id} className={styles.player}>
      {t.thumbnailUrl && <img src={t.thumbnailUrl} alt="" loading="lazy"/>}
      <div><small>{t.language}{last?.completedAt ? " · Completed" : last?.position ? " · Resume" : ""}</small>
        <StudyAudioPlayer id={t.id} title={t.title} position={last?.completedAt?0:last?.position??0} completed={!!last?.completedAt}/>
      </div>
    </div>
  }
  const extra=tracks.filter(t=>recordingCategory(t.topic)==="other");
  if(!selected) return <section className={styles.library}>
    <h2>Audio quests</h2>
    <div className={styles.grid}>{audioCategories.map(c=>{
      const all=tracks.filter(t=>recordingCategory(t.topic)===c[0]);
      const count=new Set(all.map(t=>t.title)).size;
      const done=new Set(all.filter(t=>t.sessions?.[0]?.completedAt).map(t=>t.title)).size;
      return <Link key={c[0]} href={base+"&category="+c[0]} className={styles.tile}>
        <QuestCover category={c}/><strong>{c[1]}</strong>
        <span>{done?done+" completed · ":""}{count ? count+" available" : "10 quests · Coming soon"}<Icon name="arrow-right" size={16}/></span>
      </Link>
    })}</div>
    {extra.length>0 && <><h2>More recordings</h2>{extra.map(t=><div key={t.id}><h3>{t.title}</h3>{player(t)}</div>)}</>}
  </section>
  const list=quests[selected[0]];
  const titles=[...new Set([...list,...group.map(t=>t.title)])];
  const now=group.find(t=>t.id===playing && (!lang || t.language===lang));
  const link=(id:string)=>base+"&category="+category+(lang?"&language="+encodeURIComponent(lang):"")+"&listen="+encodeURIComponent(id)+"#listen";
  return <section className={styles.library}>
    <Link href={base} className="tp-btn tp-btn-ghost">← All categories</Link>
    <h2>{selected[1]}</h2>
    {languages.length>1 && <nav className={styles.languages} aria-label="Audio language">
      {["",...languages].map(l=><Link key={l} aria-current={l===(lang??"")?"page":undefined} className="tp-btn tp-btn-ghost" href={base+"&category="+category+(l?"&language="+encodeURIComponent(l):"")}>{l||"All languages"}</Link>)}
    </nav>}
    {now && <section key={now.id} className={styles.now} id="listen">
      <h3>{now.title}</h3>{player(now)}
    </section>}
    <div className={styles.episodes}>{titles.flatMap((title,index)=>{
      const files=group.filter(t=>t.title===title && (!lang || t.language===lang));
      return (files.length?files:[null]).map(t=>{
        const saved=t?.sessions?.[0],duration=t?.seconds??0;
        const progress=saved?.completedAt?100:duration ? Math.min(100,Math.round(100*(saved?.position??0)/duration)):0;
        const art=<>
          <div className={styles.cover}>
            {t?.thumbnailUrl?<img alt="" src={t.thumbnailUrl} loading="lazy"/>:<QuestCover category={selected} episode={index+1}/>}
            <b>{t ? duration ? Math.floor(duration/60)+":"+String(duration%60).padStart(2,"0") : "Listen" : "Coming soon"}</b>
            {!!progress && <i style={{width:progress+"%"}}/>}
          </div>
          <div className={styles.caption}><div><h3>{title}</h3>
            {t&&<small>{t.language}{saved?.completedAt?" · Completed":saved?.position?" · Resume": " · Listen"}</small>}
          </div></div>
        </>;
        return t ? <Link key={t.id} href={link(t.id)} aria-current={t.id===playing?"true":undefined}>{art}</Link> : <article key={title}>{art}</article>;
      });
    })}</div>
  </section>
}
