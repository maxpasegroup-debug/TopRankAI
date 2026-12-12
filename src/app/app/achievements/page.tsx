import { BadgeCollection } from "@/components/platform/app/BadgeCollection";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { requireStudyUser } from "@/server/platform/study-access";
import { getAchievementProgress, getMembershipBadges, getActivityBadges } from "@/server/platform/achievements";
import "./badges.css";

export const metadata = { title: "Achievements" };

export default async function AchievementsPage() {
  const locked = await lockedFeature("Achievements");
  if (locked) return locked;
  const user = await requireStudyUser();
  const [training, membership, activities] = await Promise.all([
    getAchievementProgress(user.id), getMembershipBadges(user.id), getActivityBadges(user.id),
  ]);
  const badges = training.items.map(b => ({
    title: b.title, code: b.code, description: b.description, icon: b.icon,
    proOnly: false, earnedAt: b.earnedAt?.toISOString() ?? null,
    progress: b.metric === "ACCURACY" ? b.value + "% of " + b.threshold + "%" : b.value + " of " + b.threshold,
  }));
  const all = [...badges, ...membership, ...activities];
  const next = activities.filter(b => !b.earnedAt).sort((a,b) =>
    b.value / b.target - a.value / a.target || a.target - b.target)[0];
  const count = all.filter(b => b.earnedAt).length;
  return <div className="studio-stack">
    <header className="studio-panel badge-header">
      <h1>Achievements</h1>
      <p>{count} of {all.length} unlocked across all your dreams. Select a badge to see how to earn it or when you earned it.</p>
      {next ? <div className="badge-target">
        <div><strong>Next badge · {next.title}</strong><span>{next.remaining}</span></div>
        <div className="badge-meter" role="progressbar" aria-label={next.title} aria-valuenow={next.value}
          aria-valuemin={0} aria-valuemax={next.target} aria-valuetext={next.progress}>
          <span style={{width: (100 * next.value / next.target) + "%"}} />
        </div>
        <small>{next.progress}</small>
      </div> : <strong>All activity milestones earned</strong>}
    </header>
    <BadgeCollection title="Correct answers" items={activities.filter(b => b.icon === "target")} />
    <BadgeCollection title="Brain Studio" items={activities.filter(b => b.icon === "pulse")} />
    <BadgeCollection title="Ranking Tests" items={activities.filter(b => b.icon === "trophy")} />
    <BadgeCollection title="Membership" items={membership} />
    {badges.length > 0 && <BadgeCollection title="Training" items={badges} />}
  </div>;
}
