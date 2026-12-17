import type { CSSProperties, ReactNode } from "react";
import type { Playfield, SkillBoard, Turn } from "@/shared/skill-boards/types";
import { neighbours } from "@/shared/skill-boards/types";
import { groups } from "@/shared/skill-boards/rules";
import "./living-boards.css";

export type BoardProps = {
  board: SkillBoard;
  view: Playfield;
  turn: Turn;
  choose: (move:number) => void;
};
type Point = { x:number; y:number };
const position = ({x,y}:Point, w:number, h:number) => ({left:x/w*100+"%",top:y/h*100+"%"});

function Target({state:{view,turn,choose}, i, style, children}:{
  state:BoardProps; i:number; style:CSSProperties; children?:ReactNode
}) {
  const tile=view.board[i];
  return <button type="button" data-move={i} style={style} aria-label={tile.label}
    aria-pressed={tile.active} disabled={turn.done || tile.disabled} onClick={()=>choose(i)}>{children}</button>;
}

function Reed({x,y,flip=false}:{x:number;y:number;flip?:boolean}) {
  return <g transform={"translate("+x+" "+y+") scale("+(flip?-1:1)+" 1)"}>
    <path d="M0 0Q-15 -62 -44 -83Q-32 -35 0 0M-5 -2Q-5 -58 18 -81Q15 -37 0 0" fill="#55853b"/>
    <path d="M-2 0L-17 -99M7 0L5 -79" stroke="#d4ab50" strokeWidth="5" />
    <path d="M-17 -98L-21 -123M5 -78L4 -97" stroke="#9a5738" strokeLinecap="round" strokeWidth="12" />
    <path d="M2 4Q23 -41 49 -44Q24 -5 2 4M6 5Q-44 3 -55 -41Q-22 -32 6 5" fill="#aac551"/>
  </g>;
}

export function Frog({right}:{right:boolean}) {
  return <svg viewBox="0 0 100 88" aria-hidden="true" style={{transform:right?"none":"scaleX(-1)"}}>
    <g stroke={right?"#355f38":"#204773"} strokeWidth="3" strokeLinejoin="round" fill={right?"#96d84e":"#69c6ff"}>
      <path d="M54 74Q92 84 79 57Q75 29 41 32Q14 32 17 66Q14 77 54 74"/>
      <ellipse cx="54" cy="58" rx="23" ry="18" fill="#fff3b4" stroke="none"/>
      <path d="M21 67Q1 53 13 49Q25 41 39 67L22 71L31 76H6Z"/>
      <path d="M55 62L50 77H71L61 71L64 61"/>
      <path d="M22 28Q15 4 37 5Q47 5 50 17L65 16Q70 6 80 8Q94 9 91 28C113 62 1 65 22 28Z"/>
    </g>
    {[37,79].map(x=><g key={x}><circle cx={x} cy="21" r="11" fill="#fff"/><circle cx={x+4} cy="21" r="6" fill="#18364d"/><circle cx={x+5} cy="18" r="2" fill="#fff"/></g>)}
    <path d="M48 37Q64 45 77 36" fill="none" stroke="#21383b" strokeWidth="3" strokeLinecap="round"/>
    <ellipse cx="36" cy="36" rx="7" ry="4" fill="#fd9f86"/>
  </svg>;
}

export function Pond(state:BoardProps) {
  const cells=state.turn.cells, width=860, height=420;
  const pads = cells.map((_,i)=>{
    const f=i/(cells.length-1);
    return {x:80+700*f,y:239-95*Math.sin(f*Math.PI*2)};
  });
  // Frogs travelling in one direction never pass each other. Stable identities let each one jump.
  const frogs = [1,2].flatMap(v=>cells.flatMap((value,i)=>value===v?[{i,v}]:[]));
  return <div className="landscape pond" aria-label="Cross the stream">
    <svg className="scenery" aria-hidden="true" viewBox="0 0 860 420">
      <defs><linearGradient id="river" x2="0" y2="1"><stop stopColor="#134d57"/><stop offset=".5" stopColor="#238989"/><stop offset="1" stopColor="#104960"/></linearGradient></defs>
      <rect width={width} height={height} fill="url(#river)"/>
      <path d="M0 70Q310 0 430 104T860 109M0 360Q310 284 460 370T860 363" stroke="#82d6bb" strokeWidth="33" opacity=".1" fill="none"/>
      {Array.from({length:44},(_,i)=><path key={i} d={"M"+((61*i)%850)+" "+((113*i)%416)+"q20 5 35 -1"} fill="none" stroke="#a8f5de" strokeWidth="3" strokeLinecap="round" opacity=".22"/>)}
      <path d="M0 387Q105 329 225 394T511 410L0 460ZM646 0Q818 131 860 148V0Z" fill="#b4ca61" stroke="#668b48" strokeWidth="9"/>
      <Reed x={48} y={398}/><Reed x={821} y={131} flip/><Reed x={165} y={442} flip/>
      {pads.map(({x,y},i)=><g key={i} transform={"translate("+x+" "+y+")"}>
        <ellipse cy="11" rx="52" ry="35" fill="#083848" opacity=".5"/>
        <ellipse cy="10" rx="58" ry="39" stroke="#c1f5d8" strokeWidth="2" fill="none" opacity=".55"/>
        <path d="M0 0L38 23A50 34 0 1 1 50 0Z" fill="#7fbd55" stroke="#c2e878" strokeWidth="4"/>
        <path d="M-40 0H0L-20 -26M-22 25L0 0L20 -26" stroke="#5f9d4a" strokeWidth="3" fill="none"/>
      </g>)}
      <g fill="#d6f9f0" fontSize="32" fontWeight="bold"><text x="45" y="70">←</text><text x="776" y="382">→</text></g>
    </svg>
    {pads.map((pt,i)=><Target state={state} key={i} i={i} style={position(pt,width,height)} />)}
    {frogs.map(({i,v},id)=><div className="frog-sprite" key={id} style={position(pads[i],width,height)}>
      <div key={i}><Frog right={v===1}/><b>{v===1?"→":"←"}</b></div></div>)}
  </div>;
}

export function Bird({kind}:{kind:string}) {
  const shade:Record<string,string>={"🦜":"#45bc7c","🐧":"#5e6187","🦉":"#b1673c","🐤":"#ffca40","🦆":"#34c4df","🦩":"#ff79a2"};
  return <svg aria-hidden="true" viewBox="0 0 64 72">
    <path d="M25 55v11h-6m22 -11v11h-6" stroke="#d67a37" strokeWidth="4" fill="none" strokeLinecap="round"/>
    <path d="M6 43Q3 8 32 8T58 45Q57 63 31 62Q9 61 6 43Z" fill={shade[kind]} stroke="#283737" strokeWidth="2"/>
    <ellipse cx="32" cy="49" rx="15" ry="12" fill="#fff4da" opacity=".84"/>
    {kind==="🦉"?<path d="M9 23L8 4L26 12H39L55 4L54 23" fill="#7d462e"/>:
      <path d="M26 12Q16 -2 29 4L34 8Q47 -4 42 9L36 14" fill={shade[kind]}/>}
    {[21,43].map(x=><g key={x}><circle cx={x} cy="30" r={kind==="🦉"?12:10} fill="#fff"/><circle cx={x+1} cy="31" r="6" fill="#243444"/><circle cx={x+3} cy="29" r="2" fill="white"/></g>)}
    <path d={kind==="🦆"?"M19 39Q32 30 45 39Q32 49 19 39":"M25 38L32 34L39 38L32 46Z"} fill="#ff952d" stroke="#a44c17" strokeWidth="1.5"/>
    {kind==="🦜" && <path d="M6 35Q-3 48 10 56L12 42" fill="#167a5d"/>}
    {kind==="🦩" && <path d="M27 40L32 48L37 40" fill="#4e3750"/>}
  </svg>;
}
export function Tree(state:BoardProps) {
  const {board,turn}=state, flocks=groups(turn.cells,board.target);
  const height=flocks.length/2*142+74;
  return <div className="landscape tree" style={{aspectRatio:"700/"+height}}>
    <svg className="scenery" viewBox={"0 0 700 "+height} aria-hidden="true">
      <defs><linearGradient id="forest" x2="0" y2="1"><stop stopColor="#97d5cb"/><stop offset="1" stopColor="#e6e9a0"/></linearGradient></defs>
      <rect width="700" height={height} fill="url(#forest)"/>
      <circle fill="#fff4be" cx="584" cy="65" r="46"/>
      {[18,96,206,508,627,697].map((x,i)=><g key={x}><path d={"M"+x+" "+height+"l20 -410"} stroke="#648d6e" strokeWidth="21" opacity=".36"/><ellipse cx={x} cy={height-170+(i%3)*40} rx="120" ry="230" fill={["#82bc86","#529977","#3d896f"][i%3]}/></g>)}
      <path d={"M285 "+height+" Q362 350 306 0H403Q340 330 436 "+height+"Z"} fill="#844628"/>
      <path d={"M318 "+height+"Q365 352 340 -10"} stroke="#b9693b" strokeWidth="25" fill="none"/>
      {flocks.map((_,i)=><g key={i} transform={"translate(350 "+(138+142*Math.floor(i/2))+") scale("+(i%2?1:-1)+" 1)"}>
        <path d="M0 53C70 -6 182 30 303 -8Q260 22 133 23Q53 32 0 89" fill="#804229"/>
        <path d="M12 48Q58 7 133 8T293 -6" fill="none" stroke="#c77b43" strokeWidth="11" strokeLinecap="round"/>
        <path d="M278 0Q266 -45 300 -51Q306 -21 278 0Q298 -32 325 -23Q320 0 278 0" fill="#245f45"/>
      </g>)}
      {Array.from({length:11},(_,i)=><circle key={i} cx={i*73} cy={i%3*13-42} r="65" fill={i%2?"#28735b":"#378361"}/>)}
    </svg>
    {flocks.map((birds,i)=><Target state={state} key={i} i={i} style={position({x:i%2?516:184,y:105+142*Math.floor(i/2)},700,height)}>
      {birds.map((kind,j)=><span key={j+"-"+kind} className="branch-bird"><Bird kind={board.art[kind]}/></span>)}
      {!birds.length && <span className="open-branch">＋</span>}
    </Target>)}
  </div>;
}

export function Traveller({kind}:{kind:string}) {
  if(kind==="parcel") return <svg viewBox="0 0 90 100">
    <path fill="#de6934" d="M30 95Q-5 75 7 43Q27 53 29 69V50H67V93Z"/>
    <path fill="#fff1db" d="M7 43Q22 47 22 60L6 64ZM36 98V66H60V98"/>
    <path fill="#f3893c" d="M10 60L16 26L13 1L37 16H58L80 0L78 31L88 55L50 78Z"/>
    <path fill="#fff1db" d="M10 60L31 49L50 60L67 48L88 55L50 78Z"/>
    <path fill="#3b2a32" d="M40 60H58L50 69Z"/><circle cx="34" cy="42" r="5"/><circle cx="65" cy="41" r="5"/>
  </svg>;
  if(kind==="ice")return <svg viewBox="0 0 100 112">
    <path d="M29 96L13 105H50L47 93M65 96L84 105H52L54 93" fill="#ed8b23"/>
    <path d="M13 81Q-8 96 12 54Q18 4 50 4Q84 4 88 55Q108 94 87 81Q82 101 51 101Q18 101 13 81Z" fill="#1c3047"/>
    <ellipse cx="50" cy="68" rx="28" ry="30" fill="#fff"/>
    <circle cx="36" cy="39" r="16" fill="white"/><circle cx="64" cy="39" r="16" fill="white"/>
    <circle cx="36" cy="38" r="6"/><circle cx="64" cy="38" r="6"/>
    <path d="M38 47L50 42L62 47L50 56Z" fill="#ffad40"/>
    <path d="M17 57Q48 69 83 55L85 68L70 72L74 94L58 94L56 73Q30 74 15 68Z" fill="#e24749"/>
  </svg>;
  return <svg viewBox="0 0 100 100">
    <path d="M42 89Q-5 105 7 63" stroke="#db8791" strokeWidth="6" fill="none"/>
    <ellipse cx="51" cy="76" rx="26" ry="22" fill="#8382a2"/>
    {[23,77].map(x=><circle key={x} cx={x} cy="28" r="18" stroke="#656884" strokeWidth="8" fill="#f8a7b3"/>)}
    <path d="M20 46Q20 13 50 13T80 46Q77 78 51 87Q23 78 20 46" fill="#989bb8" stroke="#494559" strokeWidth="3"/>
    <ellipse cx="50" cy="67" rx="20" ry="16" fill="#fff5dc"/>
    <circle cx="36" cy="47" r="7"/><circle cx="64" cy="47" r="7"/><ellipse cx="50" cy="63" rx="9" ry="6" fill="#d35d6e"/>
  </svg>;
}

function Block({ice}:{ice:boolean}) {
  return <g>
    <path d="M-39 -21L0 -46L39 -21V21L0 46L-39 21Z" fill={ice?"#b9f9ff":"#7f584c"}/>
    <path d="M-37 -20L0 3V44L-37 19Z" fill={ice?"#74c2eb":"#b6663e"}/>
    <path d="M37 -20L0 3V44L37 19Z" fill={ice?"#458cca":"#824634"}/>
    <path d="M-37 -21L0 -44L37 -21L0 2Z" fill={ice?"#eeffff":"#e49a65"}/>
  </g>;
}

// The visual coordinates and hit targets share the same projection. Every input
// still becomes a sequence of ordinary moves, checked by the server on save.
export function Expedition(state:BoardProps) {
  const {turn,board}=state, {game,columns:w,target}=board;
  const ice=game==="ice", cargo=game==="parcel", maze=game==="burrow";
  const h=cargo ? 715 : 860, size=720/w;
  const points=turn.cells.map((_,i)=>{
    const x=i%w, y=Math.floor(i/w);
    return cargo ? {x:430+(x-y)*size*.54, y:351+(x+y-w+1)*size*.33} :
      {x:70+size*(x+.5),y:70+size*(y+.5)};
  });
  const player=turn.cells.indexOf(2), crate=turn.cells.indexOf(3);
  const trail=maze ? points.map((p,i)=>board.cells[i]===1 ? "" :
    neighbours(i,w,points.length).filter(j=>j>i && board.cells[j]!==1)
      .map(j=>"M"+p.x+" "+p.y+"L"+points[j].x+" "+points[j].y).join("")).join(""):"";
  const at=(p:Point) => "translate("+p.x+" "+p.y+")";
  const adjacent=neighbours(player,w,points.length);
  return <div className={"landscape expedition expedition-"+game} style={{aspectRatio:"860/"+h}}>
    <svg viewBox={"0 0 860 "+h} className="scenery" aria-hidden="true">
      {maze && <>
        <defs><radialGradient id="lawn"><stop stopColor="#9abd53"/><stop offset="1" stopColor="#41804a"/></radialGradient></defs>
        <rect width="860" height="860" fill="url(#lawn)"/>
        {Array.from({length:230},(_,i)=><path d={"M"+(i*153%860)+" "+(i*367%860)+"l-7 -14 8 5 7 -12 -4 18Z"} key={i} fill={i%2?"#d8dd68":"#48894a"} opacity=".5"/>)}
        <path d={trail} stroke="#426a3e" strokeWidth={size*.85} fill="none" strokeLinecap="round"/>
        <path d={trail} stroke="#e8bf77" strokeWidth={size*.78} fill="none" strokeLinecap="round"/>
        <path d={trail} stroke="#ffe599" strokeWidth={size*.59} fill="none" strokeLinecap="round"/>
        {points.map((p,i)=>board.cells[i]===1 && <g key={i} transform={at(p)+" scale("+size/104+")"}>
          <ellipse rx="44" ry="36" cy="7" fill="#245c40"/>
          <circle cx="-18" cy="-9" r="29" fill="#3c8443"/>
          <circle cx="20" cy="-12" r="28" fill="#326e41"/>
          <circle cy="-23" r="30" fill="#59a14d"/>
          <path d="M-20 -26Q-7 -47 12 -41" stroke="#93c958" strokeWidth="9" strokeLinecap="round" fill="none"/>
          {i%3===0&&<g fill="#ffd36a"><circle cx="16" cy="-2" r="7"/><circle cx="31" cy="6" r="5"/></g>}
        </g>)}
      </>}
      {ice && <>
        <defs><linearGradient id="glacier" x2=".24" y2="1"><stop stopColor="#ddfbff"/><stop offset="1" stopColor="#80cfec"/></linearGradient></defs>
        <rect width="860" height="860" fill="#287caa"/>
        {Array.from({length:12},(_,i)=><path key={i} d={"M0 "+(i*78)+"q55 -27 108 0t108 0t108 0t108 0t108 0t108 0t108 0t108 0"} fill="none" stroke="#65c8d7" strokeWidth="7"/>)}
        <path d="M69 84L118 54H663L728 64L796 120V686L770 766L726 797H112L60 757V228Z" fill="url(#glacier)" stroke="#efffff" strokeWidth="12"/>
        <path d="M92 347L495 90M125 718L730 307M309 783L755 473" fill="none" stroke="#fff" opacity=".23" strokeWidth="24"/>
        {points.map((p,i)=>board.cells[i]===1 && <g key={i} transform={at(p)+" scale("+size/101+")"}><Block ice/></g>)}
      </>}
      {cargo && <>
        <path d="M41 350L430 590L819 350V380L430 623L41 380Z" fill="#805442"/>
        {points.map((p,i)=><g key={i} transform={at(p)+" scale("+size/100+")"}>
          <path d="M-55 0L0 -34L55 0L0 34Z" fill={i===target?"#ffc144":(i+Math.floor(i/w))%2?"#ebd393":"#ffe3a2"}/>
          {board.cells[i]===1 && <g transform="translate(0 -24)"><Block ice={false}/></g>}
        </g>)}
      </>}
      {points.map((p,i)=>!ice && adjacent.includes(i) && turn.cells[i]===0 && <circle key={i} cx={p.x} cy={p.y} r={size*.083} fill="#84522e" opacity=".6"/>)}
      <text x={points[target].x} y={points[target].y+size*.21} fontSize={size*.63} textAnchor="middle">{ice?"🐟":maze?"🧀":"🏁"}</text>
    </svg>
    {points.map((pt,i)=><Target state={state} key={i} i={i} style={{...position(pt,860,h),width:size/8.6+"%",height:size*(cargo ? .65 : 1)/h*100+"%"}}/>)}
    {crate>=0 && <div aria-hidden="true" className="moving-piece crate" style={{...position(points[crate],860,h),width:size/10+"%"}}>
      <svg viewBox="0 0 100 100"><path d="M4 29L50 3L96 29V74L50 98L4 74Z" fill="#e58a39" stroke="#875034" strokeWidth="4"/>
        <path d="M5 29L50 53L95 29L50 5Z" fill="#ffca71"/><path d="M50 53L94 29V74L50 96Z" fill="#b26530"/>
        <path d="M20 20L64 44V66L78 58V36L34 13Z" fill="#ffecac"/></svg>
    </div>}
    <div aria-hidden="true" className="moving-piece" style={{...position(points[player],860,h),width:size/10+"%"}}>
      <Traveller kind={game}/>
    </div>
  </div>;
}

export function NightSky(state:BoardProps) {
  const {board,turn}=state, w=board.columns;
  // Warp the lattice into a web. The lines, not visual proximity, define switches.
  const dots=turn.cells.map((_,i)=>{
    const angle=(i%w)*Math.PI*2/w+.38, radius=112+Math.floor(i/w)*110;
    return {x:380+Math.cos(angle)*radius,y:380+Math.sin(angle)*radius};
  });
  return <div className="landscape web">
    <svg className="scenery" viewBox="0 0 760 760" aria-hidden="true">
      <defs><radialGradient id="twilight"><stop stopColor="#323766"/><stop offset=".88" stopColor="#152842"/><stop offset="1" stopColor="#11233c"/></radialGradient></defs>
      <circle cx="380" cy="380" r="380" fill="url(#twilight)"/>
      {Array.from({length:96},(_,i)=><circle key={i} r={1+i%3} cx={380+Math.sin(i*4.76)*(i*23%364)} cy={380+Math.cos(i*4.76)*(i*23%364)} fill="#b5ccfc" opacity=".45"/>)}
      <path d="M375 343A39 39 0 1 0 414 392A38 38 0 0 1 375 343" fill="#fff2bb"/>
      {dots.flatMap(({x,y},i)=>neighbours(i,w,dots.length).filter(j=>j>i).map(j=>
        <line key={i+"-"+j} x1={x} y1={y} x2={dots[j].x} y2={dots[j].y} stroke={turn.cells[i]&&turn.cells[j]?"#ebcc7b":"#7495b5"} strokeWidth="3"/>))}
    </svg>
    {dots.map((pt,i)=><Target state={state} key={i} i={i} style={{...position(pt,760,760),width:Math.min(12,80/w)+"%"}}>
      <span>{turn.cells[i]?"✦":"•"}</span></Target>)}
  </div>;
}

export function Swarm(state:BoardProps) {
  const {turn,board}=state, n=turn.cells.length;
  return <div className="landscape swarm">
    <svg viewBox="0 0 700 480" className="scenery" aria-hidden="true">
      <rect width="700" height="480" fill="#a9e3eb"/>
      <circle cx="627" cy="64" r="80" fill="#ffe4a0"/>
      <path d="M0 344Q508 67 700 218V480H0Z" fill="#75ae6a"/>
      <path d="M0 235Q322 168 700 470V480H0Z" fill="#447e55"/>
      <path d="M0 420Q497 254 700 393V480H0Z" fill="#255d51"/>
      {Array.from({length:29},(_,i)=><g key={i} transform={"translate("+(i*24)+" "+(433-(i*67%68))+")"}>
        <path d="M0 0l-5 120" stroke="#a2c358" strokeWidth="4"/>
        <path d="M0 0C-31 -45 -39 13 -6 11Q1 37 14 15Q45 -6 12 0Q7 -33 0 0" fill={i%2?"#ffe494":"#ff9397"}/>
      </g>)}
    </svg>
    {turn.cells.map((v,i)=>{
      const angle=(i/n)*Math.PI*2;
      const pos={x:350+Math.cos(angle)*257,y:220+Math.sin(angle)*154};
      return <Target key={i} i={i} state={state} style={{...position(pos,700,480),animationDelay:(-i*.62)+"s"}}>
        {Array.from({length:1+Math.floor(v/3)},(_,j)=><span key={j}>{board.art[v%3]}</span>)}
      </Target>;
    })}
    <strong>{turn.picked.length} / 3</strong>
  </div>;
}
