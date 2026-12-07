import { Icon, type IconName } from "./Icon";

const identities: Record<string, { icon: IconName; label: string; themes: string[] }> = {
  "civil-services-psc": { icon: "landmark", label: "Public service", themes: ["Society", "Governance", "Current affairs"] },
  "central-recruitment": { icon: "landmark", label: "Government careers", themes: ["Reasoning", "Aptitude", "Awareness"] },
  defence: { icon: "shield", label: "Defence & leadership", themes: ["Knowledge", "Discipline", "Service"] },
  "banking-insurance": { icon: "bank", label: "Finance & opportunity", themes: ["Numbers", "Reasoning", "Awareness"] },
  railways: { icon: "compass", label: "Connecting India", themes: ["Aptitude", "Technical skills", "Awareness"] },
  "engineering-technology": { icon: "cpu", label: "Ideas into innovation", themes: ["Mathematics", "Science", "Problem solving"] },
  "medical-health": { icon: "pulse", label: "A future in healthcare", themes: ["Science", "Understanding", "Care"] },
  management: { icon: "chart", label: "Think. Decide. Lead.", themes: ["Quantitative skills", "Language", "Reasoning"] },
  law: { icon: "scale", label: "A voice for justice", themes: ["Reading", "Reasoning", "Legal awareness"] },
  "design-architecture": { icon: "pen", label: "Imagine what comes next", themes: ["Observation", "Creativity", "Spatial thinking"] },
  "teaching-research": { icon: "book", label: "Inspire the next generation", themes: ["Learning", "Subject knowledge", "Research"] },
  "university-admissions": { icon: "cap", label: "Your next academic chapter", themes: ["Subject knowledge", "Discovery", "Opportunity"] },
  "state-entrance": { icon: "map-pin", label: "Opportunity closer to home", themes: ["Your state", "Your course", "Your future"] },
  agriculture: { icon: "sun", label: "Growing a better tomorrow", themes: ["Science", "Sustainability", "Innovation"] },
  hospitality: { icon: "compass", label: "A world of possibilities", themes: ["Service", "Communication", "Aptitude"] },
  professional: { icon: "medal", label: "Take your expertise further", themes: ["Knowledge", "Application", "Professional skills"] },
  "school-entrance": { icon: "book", label: "Build strong foundations", themes: ["Language", "Mathematics", "Curiosity"] },
  "state-recruitment": { icon: "map-pin", label: "Serve your community", themes: ["Local knowledge", "Aptitude", "Public service"] },
};

export function ExamSymbol({ category, size = 24 }: { category: string; size?: number }) {
  return <Icon name={(identities[category] ?? identities["university-admissions"]).icon} size={size} />;
}

export function ExamIdentity({ category, code, state }: { category: string; code: string; state?: string }) {
  const identity = identities[category] ?? identities["university-admissions"];
  return <div className="tp-exam-identity" aria-hidden="true">
    <div className="tp-identity-top"><span>THE NEXT CHAPTER</span><span>{state ?? "INDIA"}</span></div>
    <div className="tp-identity-scene">
      <div className="tp-identity-orbit tp-identity-orbit-one"/><div className="tp-identity-orbit tp-identity-orbit-two"/>
      <div className="tp-identity-paper"><span/><span/><span/><Icon name="check" size={20}/></div>
      <div className="tp-identity-emblem"><ExamSymbol category={category} size={100}/></div>
      <div className="tp-identity-star"><Icon name="spark" size={25}/></div>
      <span className="tp-identity-coordinate">KNOWLEDGE → POSSIBILITY</span>
    </div>
    <div className="tp-identity-bottom"><strong>{code.replace(/_/g, " ")}</strong><p>{identity.label}</p><div>{identity.themes.map(theme=><span key={theme}>{theme}</span>)}</div></div>
  </div>;
}
