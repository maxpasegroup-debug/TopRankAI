import Link from "next/link";
import { requireAuth } from "@/server/auth/session";
import { hasPro } from "@/server/platform/pro";
import { Icon } from "@/components/platform/Icon";

const offers = {
  "Training Arena": { title: "Make exam practice a daily habit", benefit: "Prepare a timed paper for your exam and review the questions you missed.", art: "training-view" },
  "Notes": { title: "Turn missed questions into revision notes", benefit: "Save explanations from your papers and ask EVA about the parts you want to revisit.", art: "journey" },
  "Brain Studio": { title: "Sharpen your skills between papers", benefit: "Practise recall and reasoning with short study games.", art: "brain" },
  "My Evolution": { title: "See how your scores change", benefit: "Follow your accuracy and pace from your first paper, and see where to focus next.", art: "evolution" },
  "My Rank": { title: "Take your place on the leaderboard", benefit: "Join the weekly ranking test and compare your performance.", art: "trophy" },
  "Talk to EVA": { title: "Work through your doubts with EVA", benefit: "Ask about a question, a note or your latest result while you study.", art: "training-view" },
  "Achievements": { title: "Celebrate your study milestones", benefit: "Collect achievements as you practise and see what you can earn next.", art: "trophy" },
  "AI Wallet": { title: "Choose your monthly study plan", benefit: "Compare your credit allowance and the practice included with each plan.", art: "journey" },
  "Refer & Earn": { title: "Invite a study partner", benefit: "Share your referral link and track the rewards you earn.", art: "summit" },
} as const;
type MemberFeature = keyof typeof offers;

export function SubscriptionPanel({ name }: { name: MemberFeature }) {
  const { title, benefit, art } = offers[name];
  return <section className="subscription-panel" aria-labelledby="subscription-heading">
    <div className="subscription-copy">
      <p className="subscription-tiers">Standard &amp; Pro</p>
      <h1 id="subscription-heading">{title}</h1>
      <p className="subscription-benefit">{benefit}</p>
      <div className="subscription-actions">
        <Link className="tp-btn" href="/app/subscriptions?view=plans">Compare plans <Icon name="arrow-right" size={18} /></Link>
        {name === "Training Arena" && <Link className="subscription-intro" href="/app/intro">My introductory mock</Link>}
      </div>
    </div>
    <img className="subscription-art" src={`/brand/studio-art/${art}.svg`} alt="" width={240} height={190} decoding="async" />
  </section>;
}

export async function lockedFeature(name: MemberFeature) {
  const user = await requireAuth();
  return await hasPro(user.id) ? null : <SubscriptionPanel name={name} />;
}
