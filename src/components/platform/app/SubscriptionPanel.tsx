import Link from "next/link";
import { requireAuth } from "@/server/auth/session";
import { hasPro } from "@/server/platform/pro";
import { Icon } from "@/components/platform/Icon";

export function SubscriptionPanel({ name }: { name: string }) {
  return <section className="studio-panel subscription-panel">
    <span className="tp-feature-icon"><Icon name="lock" /></span>
    <h1>{name}</h1>
    <p>Unlock {name} with a Standard or Pro subscription.</p>
    <Link className="tp-btn" href="/app/subscriptions?view=plans">View subscription plans</Link>
    {name === "Training Arena" && <Link className="tp-btn tp-btn-ghost" href="/app#intro-mock">My introductory mock</Link>}
    {name === "Settings & Help" && <div className="tp-row tp-wrap tp-gap-12"><Link href="/app/profile">Personal details and password</Link><a href="mailto:hello@toprankai.online">Contact support</a></div>}
  </section>;
}

export async function lockedFeature(name: string) {
  const user = await requireAuth();
  return await hasPro(user.id) ? null : <SubscriptionPanel name={name} />;
}
