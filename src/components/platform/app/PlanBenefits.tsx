import Link from "next/link";
import { planBenefits, type TrainingPlan } from "@/shared/training-wallet";
import { Icon } from "../Icon";

export function PlanBenefits({ plan, active = false, audioPublished }: { plan: TrainingPlan; active?: boolean; audioPublished: boolean }) {
  const links: Record<string, string | undefined> = {
    spark: "/app/profile/personalization",
    pulse: plan === "PRO_MONTHLY" ? "/app/brain#game-collection" : "/app/brain",
    volume: audioPublished ? "/app/brain?view=audio" : undefined,
    chart: "/app/reports/weekly",
  };
  return (
    <ul className="membership-benefits">
      {planBenefits[plan].map(({ icon, title, meta }) => {
        const href = active && links[icon];
        return (
          <li key={icon}>
            <span className="benefit-icon"><Icon name={icon} size={17} /></span>
            <span>
              {href ? <Link href={href}>{title} ↗</Link> : title}
              {icon === "volume" && !audioPublished && <small>Soon</small>}
            </span>
            {meta && <span className="benefit-meta">{meta}</span>}
          </li>
        );
      })}
    </ul>
  );
}
