import {useId} from "react";
import {audioCategories} from "@/shared/audio-categories";

export function QuestCover({category,episode=0}:{episode?:number;category:typeof audioCategories[number]}){
  const [id,,ink,light,gold]=category;
  const grad="grad-"+id+"-"+episode+"-"+useId();
  const white="#fff5e1";
  const art={
    lens:<><path d="M15 15 46 45" stroke={gold} strokeWidth="16"/><circle cx="-8" cy="-8" r="32" stroke={white} strokeWidth="10" fill={ink}/><path d="M-26-8Q-24-22-10-25" stroke={gold} strokeWidth="6"/></>,
    clock:<><path d="M-9-48H9M0-48V-30" stroke={white} strokeWidth="7"/><circle cy="5" r="38" fill={white}/><path d="M0 5V-25A30 30 0 0 1 30 5Z" fill={light}/><path d="M-15-9 0 5 18-13" stroke={ink} strokeWidth="6"/><circle cy="5" r="5" fill={gold}/></>,
    offline:<><rect x="-29" y="-44" width="58" height="88" rx="10" fill={white}/><rect x="-22" y="-32" width="44" height="58" rx="4" fill={ink}/><circle cy="35" r="4" fill={light}/><path d="M-43 40 43-40" stroke={gold} strokeWidth="10"/></>,
    lamp:<><path d="M12-4 45-24 26 38M7 40H48" stroke={white} strokeWidth="7"/><circle cx="45" cy="-24" r="6" fill={gold}/><path d="M-26-17-62 35H-2L-6-4Z" fill={gold} opacity=".65"/><circle cx="-18" cy="-12" r="12" fill={gold}/><path d="M-43-25Q19-61 3 4Z" fill={white}/><path d="M-50 34H-8" stroke={white} strokeWidth="8"/></>,
    plane:<><path d="M-60 3 56-42 12 41-18 15Z" fill={white}/><path d="M-20 15 56-42-5 24-23 40Z" fill={gold}/><path d="M-23 40-5 24 3 32Z" fill={ink}/></>,
    rise:<><path d="M-42 29V16M-14 29V3M14 29V-8M42 29V-26" stroke={white} strokeWidth="17"/><path d="M-48-7 0-28 12-42M-4-41H12V-26" stroke={gold} strokeWidth="6"/></>,
    sun:<><circle r="28" fill={gold}/>{Array.from({length:10},(_,i)=><path key={i} transform={"rotate("+i*36+")"} d="M0-39V-47" stroke={white} strokeWidth="6"/>)}</>,
    chat:<><path d="M-36-33H36Q49-33 49-19V15Q49 28 36 28H-9L-34 43V28Q-49 28-49 15V-19Q-49-33-36-33Z" fill={white}/>{[-22,0,22].map(x=><circle key={x} cx={x} cy="-2" r="7" fill={ink}/>)}</>,
    home:<><path d="M-48-14 0-43 48-14Z" fill={gold}/><path d="M-34-4V29M-11-4V29M11-4V29M34-4V29" stroke={white} strokeWidth="12"/><path d="M-47 38H47" stroke={gold} strokeWidth="9"/></>,
    heart:<path d="M0 43C-92-15-25-67 0-25 25-67 92-15 0 43Z" fill={gold}/>,
    flag:<><path d="M-30-41V40M-47 41H-12" stroke={white} strokeWidth="7"/><path d="M-26-39C5-53 16-10 51-31V10C16 29 4-12-26 2Z" fill={gold}/></>,
    compass:<><circle r="44" fill={white}/><circle r="36" fill={ink}/><path d="M-22 25-8-7 22-25 8 7Z" fill={gold}/><path d="M-22 25-8-7 8 7Z" fill={white}/><circle r="4" fill={ink}/></>,
    again:<><path d="M-38 0A38 38 0 0 1 31-22L38-12M38-33V-12H17" stroke={white} strokeWidth="8"/><path d="M38 0A38 38 0 0 1-31 22L-38 12M-38 33V12H-17" stroke={gold} strokeWidth="8"/></>,

    focus:<><circle r="40" fill={white}/><circle r="31" fill={light}/><circle r="22" fill={white}/><circle r="13" fill={ink}/><path d="M0 0 46 -44m-14 13 3-15 16-4-3 15Z" stroke={gold} strokeWidth="6" fill={gold}/></>,
    memory:<>{[-18,0,18].map((y,i)=><path key={y} d="M-53 0 0-24 53 0 0 24Z" transform={"translate(0 "+y+")"} fill={[white,gold,ink][i]} stroke={ink} strokeWidth="2"/>)}<path d="M-20 16 0 6 20 16 0 26Z" fill={gold}/></>,
    learning:<><path d="M-54-23Q-30-30 0-16Q30-30 54-23V33Q28 26 0 41Q-28 26-54 33Z" fill={gold}/><path d="M-48-31Q-20-36 0-20Q20-36 48-31V22Q20 17 0 33Q-20 17-48 22Z" fill={white}/><path d="M0-20V33M10-8l25-9M10 2l25-9M-10-8l-25-9M-10 2l-25-9" stroke={ink} strokeWidth="3"/></>,
    habit:<><rect x="-41" y="-34" width="82" height="74" rx="12" fill={white}/><path d="M-40-11H40" stroke={light} strokeWidth="9"/><path d="M-21-42V-25M21-42V-25M-17 12-5 24 20 0" stroke={ink} strokeWidth="7"/></>,
    confidence:<><path d="M-28-28H-52Q-52 4-22 6M28-28H52Q52 4 22 6M0 8V34" stroke={white} strokeWidth="7"/><path d="M-33-36H33Q34 11 0 19Q-34 11-33-36M-28 42Q0 18 28 42Z" fill={gold}/><path d="M0-27 5-17 17-15 8-6 10 5 0 0-10 5-8-6-17-15-5-17Z" fill={ink}/></>,
    stress:<><circle cy="-20" r="21" fill={gold}/>{[0,14,28].map(y=><path key={y} transform={"translate(0 "+y+")"} d="M-66 0Q-45-17-22 0T22 0T66 0" stroke={white} strokeWidth="6"/>)}</>,
    logic:<><path d="M-48 6 0-38 48 6 0 38ZM-48 6H48M0-38V38" stroke={gold} strokeWidth="4"/>{[[-48,6],[48,6],[0,-38],[0,38],[0,6]].map(([x,y])=><circle key={x+":"+y} cx={x} cy={y} r="11" fill={x?gold:white} stroke={ink} strokeWidth="3"/>)}</>,
    time:<><path d="M-34-41H34Q31-11 7 0Q31 11 34 41H-34Q-31 11-7 0Q-31-11-34-41" fill={white}/><path d="M-21-25H21L0-2ZM-25 35Q0 2 25 35" fill={light}/><path d="M-40-41H40M-40 41H40" stroke={ink} strokeWidth="8"/></>,
    exam:<><rect x="-39" y="-37" rx="7" width="69" height="82" fill={white}/><rect x="-22" y="-44" width="36" height="14" rx="4" fill={gold}/><path d="M-26-9-21-4-13-16M-26 13-21 18-13 6M-4-10H16M-4 12H12" stroke={ink} strokeWidth="4"/><path d="M12 34 48-19" stroke={gold} strokeWidth="13"/></>,
    motivation:<><circle cx="22" cy="-16" r="29" fill={gold}/><path d="M-78 37-41-19-23 7 0-40 61 37Z" fill={white}/><path d="M-78 37-41-7-34 6-25 3-17 17 0-15 17 1 22-7 61 37Z" fill={ink}/></>,
    sleep:<><path d="M13-43A44 44 0 1 0 43 17 42 42 0 0 1 13-43" fill={gold}/><path d="M27-36 31-23 44-19 31-15 27-2 23-15 10-19 23-23Z" fill={white}/></>,
    growth:<><path d="M0 37V-4" stroke={white} strokeWidth="6"/><path d="M0-5Q3-46 51-42Q46-3 0-5M0 15Q-5-26-54-20Q-44 19 0 15" fill={gold}/><path d="M-45 44Q0 14 45 44" fill={white}/></>,
  };

  const chapters:Record<typeof id,(keyof typeof art)[]>={
    focus:["focus","lens","clock","offline","flag","lamp","plane","rise","motivation","habit"],
    memory:["logic","again","time","learning","home","chat","lens","habit","lamp","exam"],
    learning:["learning","chat","logic","exam","memory","lens","lamp","again","growth","compass"],
    habit:["focus","clock","growth","sun","habit","motivation","offline","heart","again","learning"],
    confidence:["heart","growth","sun","confidence","compass","learning","motivation","chat","rise","flag"],
    stress:["exam","clock","heart","stress","logic","motivation","focus","again","sun","habit"],
    logic:["sun","logic","memory","lamp","plane","lens","learning","growth","compass","clock"],
    time:["time","flag","clock","sun","lens","habit","memory","lamp","growth","exam"],
    exam:["compass","exam","clock","focus","lens","logic","learning","habit","again","flag"],
    motivation:["compass","motivation","heart","chat","again","plane","stress","confidence","time","flag"],
    sleep:["learning","habit","sleep","stress","sun","heart","growth","lamp","clock","exam"],
    growth:["compass","lens","focus","motivation","exam","habit","learning","rise","growth","flag"],
  };
  const symbol=chapters[id][episode-1]??id;
  const shade=episode?audioCategories[(episode*5+audioCategories.indexOf(category))%audioCategories.length][3]:light;
  return <svg width="100%" height={episode?"100%":undefined} aria-hidden="true" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs><linearGradient id={grad} x1="0" y1="1" x2="1" y2="0" gradientTransform={"rotate("+episode*34+" .5 .5)"}><stop stopColor={ink}/><stop offset="1" stopColor={shade}/></linearGradient></defs>
    <path d="M0 0H300V130H0Z" fill={"url(#"+grad+")"}/>
    <circle cx={episode?188:150} cy="65" r="55" fill="white" opacity=".095"/>
    {[0,1,2,3,4].map(i=><path key={i} d="M-15 34Q40 28 79 79T223 71T330 26" transform={"translate(0 "+i*8+")"} stroke="white" opacity=".17"/>)}
    {!episode && <path d="M63 21l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM236 82l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill={gold}/>}
    <g transform={"translate("+(episode?188:150)+" 65) rotate("+((episode%3-1)*(episode?7:0))+")"} style={{filter:"drop-shadow(0 6px 5px #15142540)"}}>{art[symbol]}</g>
    {!!episode && <g fill="white" transform="translate(56 48)"><text fontSize="10" letterSpacing="1.6" fontWeight="700">QUEST</text><text y="42" fontWeight="800" fontSize="41">{String(episode).padStart(2,"0")}</text></g>}
  </svg>
}
