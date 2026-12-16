import Link from "next/link";
import { planBenefits, type TrainingPlan } from "@/shared/training-wallet";
import { Icon } from "../Icon";

export function PlanBenefits({ plan, active = false, audioPublished }: { plan: TrainingPlan; active?: boolean; audioPublished: boolean }) {
  return (
    <dl className="plan-benefits">
      {planBenefits[plan].map(({ icon, title, detail }) => (
        <div key={title}>
          <dt>
            <Icon name={icon} size={18} />
            <span>
              {title}
              {plan === "PRO_MONTHLY" && (icon === "pulse" || icon === "volume") && (
                <span className="pro-exclusive">Pro only</span>
              )}
            </span>
          </dt>
          <dd>
            {icon === "volume" && !audioPublished && <strong>Recordings coming soon. </strong>}
            {detail}
            {active && plan === "PRO_MONTHLY" && icon === "pulse" && <Link href="/app/brain#game-collection">Explore the collection →</Link>}
            {active && icon === "volume" && audioPublished && <Link href="/app/brain?view=audio">Explore the library →</Link>}
            {active && icon === "spark" && <Link href="/app/profile/personalization">Personalize EVA →</Link>}
            {active && icon === "chart" && <Link href="/app/reports/weekly">View weekly report →</Link>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
