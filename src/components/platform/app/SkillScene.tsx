import type { SkillBoard, Turn } from "@/shared/skill-boards/types";


type Scene = { board: SkillBoard; turn: Turn };

export function SkillScene({board: b, turn: t}: Scene) {
  switch (b.game) {
    case "scale": {
      const {left, right, tip} = t.weighing ?? {left:t.picked[0] ?? -1,right:-1,tip:0};
      return <div className="pearl-balance" aria-hidden="true">
        <svg viewBox="0 0 320 108">
          <path d="M144 99L160 48L176 99M122 101H198" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" fill="none"/>
          <path d="M44 47H276" stroke="#d19b43" strokeWidth="7" strokeLinecap="round" style={{transform:"rotate("+tip*9+"deg)"}}/>
          <circle cx="160" cy="47" r="9" fill="#ffe199" stroke="#714210" strokeWidth="3"/>
          {[left,right].map((pearl,i)=><g key={i} style={{transform:"translateY("+(i?tip:-tip)*18+"px)"}}>
            <path d={"M"+(i?231:19)+" 57h70q-35 40-70 0"} fill="#d19b43"/>
            {pearl>=0 && <><circle cx={i?266:54} cy="38" r="18" fill="#f2eaff" stroke="#9f88ce" strokeWidth="2"/>
              <text x={i?266:54} y="44" textAnchor="middle" fontWeight="bold" fill="#352752">{pearl+1}</text></>}
          </g>)}
        </svg>
      </div>;
    }
    case "shells":
      return <div className="shell-shore"><span aria-hidden="true">🦀</span><div aria-hidden="true">{Array.from({length:t.cells[0]},(_,i)=><i key={i}>🐚</i>)}</div>
        <strong>{t.cells[0]} shells left</strong></div>;
    case "recipe": {
      const order=t.picked;
      return <ol className="kitchen-timeline" aria-label="Cooking order">
        {t.cells.map((_,i)=><li key={i} data-ready={i<order.length}><span>{i+1}</span>{b.art[order[i]]}</li>)}
      </ol>;
    }
    case "slide":
      return <div className="stamp-goal"><span>Match this postcard</span>
        <div>{b.goal.map(v=><i key={v}>{v<0?"▫️":b.art[v]}</i>)}</div></div>;
    case "domino":
      return <div className="domino-chain" aria-label="Your trail">{[b.target,...t.picked].map((v,i)=>
        <span key={i}>{b.art[v]}</span>)}<b>{t.done?"✓":"→ ?"}</b></div>;
    default: return null;
  }
}

export function SkillPiece({board: b, turn: t, i, face}: Scene & {i:number;face:string}) {
  const v=t.cells[i];
  switch (b.game) {
    case "jars":
      return <><b>Jug {i?"B":"A"}</b><span className="water-tank">
        <i style={{height:100*v/b.goal[i]+"%"}}/>
        <span style={{backgroundSize:"100% "+100/b.goal[i]+"%"}}/>
      </span><strong>{face}</strong></>;
    case "towers":
      return <><span className="tower-flag">{i===b.target?"🏁":" "}</span>
        {t.cells.map((at,j)=>at===i && <span className="shell-disk" key={j} style={{width:50+50*(1+j)/t.cells.length+"%"}}>🐚 {j+1}</span>)}</>;
    case "pipes":
      return v ? <svg aria-hidden="true" viewBox="0 0 50 50">
        {[1,2,4,8].map((bit,d)=>v & bit ? <path key={bit} d="M25 25V-2" transform={"rotate("+d*90+" 25 25)"} stroke="currentColor" strokeWidth="9" strokeLinecap="round"/> : null)}
        <circle cx="25" cy="25" r="7" fill="currentColor"/>
        {(i===b.goal[0]||i===b.target) && <text x="25" y="32" fontSize="22" textAnchor="middle">{i===b.goal[0]?"💧":"🌱"}</text>}
      </svg> : null;
    case "scale": return <span className="pearl">{v+1}</span>;
    case "domino": return v<0?"✓":<><span>{b.art[Math.floor(v/10)]}</span><span>{b.art[v%10]}</span></>;
    default: return face;
  }
}
