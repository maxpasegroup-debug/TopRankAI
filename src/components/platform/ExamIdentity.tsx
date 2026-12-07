import { BrandPhoto } from "./BrandPhoto";
import { Icon, type IconName } from "./Icon";

const identities: Record<string, { icon: IconName; label: string; image: string; alt: string }> = {
  "civil-services-psc": { icon: "landmark", label: "Public service. Real purpose.", image: "civic", alt: "Indian public-service aspirants studying with a civic building beyond the library" },
  "central-recruitment": { icon: "landmark", label: "Your next government career", image: "civic", alt: "Aspirants preparing for public-service examinations" },
  defence: { icon: "shield", label: "Discipline. Leadership. Service.", image: "defence", alt: "Adult cadets training together on an academy-style ground" },
  "banking-insurance": { icon: "bank", label: "A future in finance", image: "finance", alt: "A financial district with quantitative study notes, charts and a calculator" },
  railways: { icon: "compass", label: "Be part of what moves India", image: "railways", alt: "A blue passenger train beside a railway platform at sunrise" },
  "engineering-technology": { icon: "cpu", label: "Turn curiosity into possibility", image: "engineering", alt: "Engineering students examining a circuit board in an electronics laboratory" },
  "medical-health": { icon: "pulse", label: "Knowledge that changes lives", image: "medical", alt: "Medical students studying anatomy in a teaching laboratory" },
  management: { icon: "chart", label: "Learn to think. Prepare to lead.", image: "finance", alt: "A modern financial district seen from a workspace with charts and study materials" },
  law: { icon: "scale", label: "A future shaped by justice", image: "law", alt: "A woman studying a legal reference book in a law library" },
  "design-architecture": { icon: "pen", label: "Make room for your imagination", image: "design", alt: "An architecture student working with a detailed scale model and drawings" },
  "teaching-research": { icon: "book", label: "Inspire the next generation", image: "learning", alt: "Learners of different ages studying together in a library" },
  "university-admissions": { icon: "cap", label: "Your next academic chapter", image: "learning", alt: "Adult learners exploring their next academic chapter" },
  "state-entrance": { icon: "map-pin", label: "Find your place. Build your future.", image: "learning", alt: "Students studying in a sunlit library" },
  agriculture: { icon: "sun", label: "Science for a greener future", image: "agriculture", alt: "An agricultural researcher and student inspecting rice plants in a research field" },
  hospitality: { icon: "compass", label: "Open a world of opportunity", image: "hospitality", alt: "A hospitality trainee preparing a welcoming hotel dining room" },
  professional: { icon: "medal", label: "Take your expertise further", image: "finance", alt: "Quantitative study materials and a calculator overlooking a financial district" },
  "school-entrance": { icon: "book", label: "Build strong foundations", image: "campus", alt: "A bright contemporary library and campus study setting" },
  "state-recruitment": { icon: "map-pin", label: "Serve your community", image: "civic", alt: "Public-service aspirants studying with a civic setting in the background" },
};

export function ExamSymbol({ category, size = 24 }: { category: string; size?: number }) {
  return <Icon name={(identities[category] ?? identities["university-admissions"]).icon} size={size} />;
}

export function ExamIdentity({ category, code, state }: { category: string; code: string; state?: string }) {
  const identity = identities[category] ?? identities["university-admissions"];
  const src = identity.image === "learning" ? "/brand/about-learning.webp" : identity.image === "campus" ? "/brand/future-campus.webp" : `/brand/exams/${identity.image}.webp`;
  return <figure className="tp-exam-photo">
    <BrandPhoto src={src} alt={identity.alt} sizes="100vw" loading="eager" fetchPriority="high" className="tp-exam-photo-image" />
    <div className="tp-exam-photo-shade" />
    <figcaption>
      <span className="tp-exam-photo-location"><Icon name="map-pin" size={14}/>{state ?? "Across India"}</span>
      <strong>{code.replace(/_/g, " ")}</strong>
      <span>{identity.label}</span>
    </figcaption>
    <span className="tp-exam-photo-note">Illustrative scene</span>
  </figure>;
}
