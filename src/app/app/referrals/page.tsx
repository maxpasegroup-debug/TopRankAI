import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { prisma } from "@/server/db";
import { requireAuth } from "@/server/auth/session";
import {
  memberInvite,
  rewardPolicy,
  rewardsWallet,
} from "@/server/platform/studio-rewards";
import { StudioHero } from "@/components/platform/app/StudioLayout";
import { InviteLink } from "@/components/platform/app/InviteLink";
export const metadata = { title: "Refer & Earn" };
export default async function Page() {
  const locked = await lockedFeature("Refer & Earn");
  if (locked) return locked;
  const user = await requireAuth(),
    [invite, wallet, joined] = await Promise.all([
      memberInvite(user.id),
      rewardsWallet(user.id),
      prisma.inviteAttribution.count({
        where: { userId: {not:user.id}, invite: { userId: user.id } },
      }),
    ]);
  const policy = rewardPolicy(),
    origin =
      process.env.APP_URL ||
      (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  return (
    <div className="studio-stack">
      <StudioHero
        title="Refer"
        accent="& earn"
        description="Invite a friend to prepare alongside you."
      />
      <div className="studio-columns">
        <section className="studio-panel">
          <h2>Your invitation</h2>
          <p>
            {joined ? joined + (joined === 1 ? " friend has" : " friends have") + " registered with your link." : "No friends have joined through your link yet."}
          </p>
          <small>Your invitation code · {invite.code}</small>
          {origin ? (
            <InviteLink url={new URL("/invite/" + invite.code, origin).href} />
          ) : (
            <p>
              Your invite link is temporarily unavailable. Please try again later.
            </p>
          )}
        </section>
        <section className="studio-panel">
          <h2>Rewards wallet</h2>
          <strong className="studio-number">{wallet.available} credits</strong>
          <p>
            {wallet.enabled ? "Earn " : "When rewards open, earn "}
            {policy.firstSubscription} credits when a friend starts a paid
            subscription and {policy.renewal} more on each paid renewal. Each
            bonus lasts until the end of that friend’s billing cycle.
          </p>
        </section>
      </div>
      <section className="studio-panel">
        <h2>Reward history</h2>
        {wallet.rows.length ? (
          wallet.rows.slice().reverse().map((r) => (
            <div className="studio-row" key={r.id}>
              <span>
                {r.paid.toLocaleDateString("en-IN")} · {r.kind}
              </span>
              <b>
                {r.earned} · {r.status}
              </b>
            </div>
          ))
        ) : (
          <p>No rewards have been recorded.</p>
        )}
      </section>
    </div>
  );
}
