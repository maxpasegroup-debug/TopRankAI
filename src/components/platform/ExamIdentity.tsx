import { Icon, type IconName } from "./Icon";

const categoryIcons: Record<string, IconName> = {
  "civil-services-psc": "landmark",
  "central-recruitment": "landmark",
  defence: "shield",
  "banking-insurance": "bank",
  railways: "compass",
  "engineering-technology": "cpu",
  "medical-health": "pulse",
  management: "chart",
  law: "scale",
  "design-architecture": "pen",
  "teaching-research": "book",
  "university-admissions": "cap",
  "state-entrance": "map-pin",
  agriculture: "sun",
  hospitality: "compass",
  professional: "medal",
  "school-entrance": "book",
  "state-recruitment": "map-pin",
};

export function ExamSymbol({ category, size = 24 }: { category: string; size?: number }) {
  return <Icon name={categoryIcons[category] ?? "cap"} size={size} />;
}

export function ExamIdentity({ code, state, subjects }: { code: string; state?: string; subjects: string[] }) {
  return <div className="guide-subject-cover">
    <div><span><Icon name="map-pin" size={16}/>{state ?? "Across India"}</span><strong>{code.replace(/_/g, " ")}</strong></div>
    {subjects.length > 0 && <nav aria-label={"Subject guide for " + code}><p>Inside this guide</p>{subjects.slice(0, 3).map((subject, index) =>
      <a key={subject} href={"#guide-subject-" + (index + 1)}>{subject}<Icon name="arrow-right" size={15}/></a>)}</nav>}
  </div>;
}
