import { gameBundlePrice } from "@/shared/skill-catalogue";
import { activityPrices, dailyPaperCost } from "@/shared/activity-prices";

export function CreditCosts() {
  const prices = [
    ["100-question daily paper", "Up to " + dailyPaperCost(100) + " credits"],
    ["180-question daily paper", "Up to " + dailyPaperCost(180) + " credits"],
    ["Study reply from EVA", activityPrices.eva + " credit"],
    ["EVA Support AI reply", activityPrices.eva + " credit"],
    ["Support team replies", "Free"],
    ["Brain Studio play or retry", activityPrices.game + " credit"],
    ["Pro · 20-game unlock", gameBundlePrice + " credits once"],
    ["Pro · 1-month audio pass", activityPrices.audioMonth + " credits"],
    ["EVA note or study plan", activityPrices.note + " credit"],
    ["General and dream assessments", "Free"],
  ];
  return <section className="credit-costs" aria-label="Credit costs">
    <h3>What your credits cover</h3>
    <dl>{prices.map(([activity, price]) => <div key={activity}>
      <dt>{activity}</dt><dd>{price}</dd>
    </div>)}</dl>
    <p>Daily papers start at {activityPrices.exam} credits. You’ll see the amount before you prepare a paper. Any unused credits are returned when it’s ready.</p>
  </section>;
}
