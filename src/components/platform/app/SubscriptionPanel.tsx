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
  "Refer & Earn": { title: "Invite a study partner", benefit: "Share your referral link and track the rewards you earn.", art: "summit" },
} as const;
type MemberFeature = keyof typeof offers;

export function SubscriptionPanel({ name }: { name: MemberFeature }) {
  const { title, benefit, art } = offers[name];
  return <div className="subscription-gate-stage"><section className="subscription-panel subscription-gate" aria-labelledby="subscription-heading">
    <img className="subscription-gate-art" src={`/brand/studio-art/${art}.svg`} alt="" draggable={false} width={240} height={170} />
    <div className="subscription-copy">
      <p className="subscription-tiers">{name}</p>
      <h1 id="subscription-heading">{title}</h1>
      <p className="subscription-benefit">{benefit}</p>
      <p className="subscription-access">Choose Standard or Pro to unlock {name}.</p>
      <div className="subscription-actions">
        <Link className="tp-btn" href="/app/subscriptions">View subscription plans <Icon name="arrow-right" size={18} /></Link>
        {name === "Training Arena" && <Link className="subscription-intro" href="/app/intro">My introductory mock</Link>}
      </div>
    </div>
  </section></div>;
}

export async function lockedFeature(name: MemberFeature) {
  const user = await requireAuth();
  return await hasPro(user.id) ? null : <SubscriptionPanel name={name} />;
}
