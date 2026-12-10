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
  const user = await requireAuth(),
    [invite, wallet] = await Promise.all([
      memberInvite(user.id),
      rewardsWallet(user.id),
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
          <p>Referral ID · {invite.code}</p>
          {origin ? (
            <InviteLink url={new URL("/invite/" + invite.code, origin).href} />
          ) : (
            <p>
              Invite sharing opens when the public app address is configured.
            </p>
          )}
        </section>
        <section className="studio-panel">
          <h2>Rewards wallet</h2>
          <strong className="studio-number">{wallet.available} credits</strong>
          <p>{wallet.pending} pending</p>
          <p>
            {wallet.enabled
              ? "Rewards are active."
              : "Earning is currently disabled."}{" "}
            {wallet.enabled ? "Policy" : "Proposed policy"} ·{" "}
            {policy.percentage}% of eligible purchased credits for{" "}
            {policy.months} months from a friend’s first purchase. Credits
            release after {policy.refundDays} days and expire {policy.validDays}{" "}
            days later.
          </p>
        </section>
      </div>
      <section className="studio-panel">
        <h2>Reward history</h2>
        {wallet.rows.length ? (
          wallet.rows.map((r) => (
            <div className="studio-row" key={r.id}>
              <span>
                {r.paid.toLocaleDateString("en-IN")} · Referral credit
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
