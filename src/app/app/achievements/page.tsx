import { BadgeCollection } from "@/components/platform/app/BadgeCollection";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { requireStudyUser } from "@/server/platform/study-access";
import { getAchievementProgress, getMembershipBadges } from "@/server/platform/achievements";
import "./badges.css";

export const metadata = { title: "Achievements" };

export default async function AchievementsPage() {
  const locked = await lockedFeature("Achievements");
  if (locked) return locked;
  const user = await requireStudyUser();
  const [training, membership] = await Promise.all([
    getAchievementProgress(user.id), getMembershipBadges(user.id),
  ]);
  const badges = training.items.map(b => ({
    title: b.title, code: b.code, description: b.description, icon: b.icon,
    proOnly: false, earnedAt: b.earnedAt?.toISOString() ?? null,
    progress: b.metric === "ACCURACY" ? b.value + "% of " + b.threshold + "%" : b.value + " of " + b.threshold,
  }));
  const all = [...badges, ...membership];
  const count = all.filter(b => b.earnedAt).length;
  return <div className="studio-stack">
    <header className="studio-panel badge-header">
      <h1>Achievements</h1>
      <p>{count} of {all.length} unlocked across all your dreams. Select a badge to see how to earn it or when you earned it.</p>
      <progress aria-label="Earned achievements" value={count} max={all.length} />
    </header>
    <BadgeCollection title="Membership" items={membership} />
    {badges.length > 0 && <BadgeCollection title="Training" items={badges} />}
  </div>;
}
