import { planForCode } from "@/shared/plans";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { discoveryFor } from "@/server/platform/discovery";
import { CoachingLine } from "@/components/platform/app/CoachingLine";
import { mockMonthlyActive } from "@/shared/daily-workload";
import Link from "next/link";
import { ProfileForm } from "@/components/platform/app/ProfileForm";
import { PasswordSettings } from "@/components/platform/app/PasswordSettings";
import { requireAuth } from "@/server/auth/session";
import { getSubscription } from "@/server/platform/subscriptions";
import { getCandidateProfile } from "@/server/platform/insights";
import { formatDate, levelLabel } from "@/server/platform/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function ProfileLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAuth();
  await getSubscription(user.id);
  const profile = await getCandidateProfile(user.id);
  if (!profile) {
    return <div className="tp-empty"><h3>Profile not found</h3></div>;
  }

  const monthly = mockMonthlyActive(profile.subscription);
  const book = monthly ? await getDreamBook(user.id) : null;
  const discovery = book?.active ? await discoveryFor(user.id,book,book.active.code) : null;
  const expired = profile.subscription?.status === "EXPIRED" || (profile.subscription?.endsAt && profile.subscription.endsAt <= new Date());
  return (
    <>
      <div className="tp-page-head">
        <div>
          <div className="tp-eyebrow">Account</div>
          <h1>Your profile</h1>
          <p>Signed in as {profile.email}. Member since {formatDate(profile.createdAt, { month: "long", year: "numeric" })}.</p>
        </div>
        <Link className="tp-btn tp-btn-ghost" href="/app/dream-book">Manage exams</Link>
      </div>

      <div className="profile-layout">
        <ProfileForm
          defaults={{
            name: profile.name,
            dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.toISOString().slice(0, 10) : "",
            gender: profile.gender ?? "PREFER_NOT_TO_SAY",
            state: profile.state ?? "Kerala",
            city: profile.city ?? "",
            education: profile.education ?? "Graduate",
            preferredLanguage: profile.preferredLanguage ?? "en",
            phone: profile.phone ?? "",
            avatarUrl: profile.avatarUrl ?? "",
            dailyStudyMinutes: profile.dailyStudyMinutes ?? 45,
            timezone: profile.timezone ?? "Asia/Kolkata",
          }}
        />


        <aside className="profile-settings" aria-label="Account settings" tabIndex={0}>
          {monthly && <section className="tp-card tp-card-pad"><h3>Personalize EVA</h3>
            <p>{discovery ? <CoachingLine state={discovery} fallback="Update your exam experience, confidence and study routine."/> : "Update your exam experience, confidence and study routine."}</p>
            <Link className="tp-btn tp-btn-soft" href="/app/profile/personalization" scroll={false}>Edit my preferences</Link>
          </section>}
          <PasswordSettings email={profile.email} />
          <section className="tp-card tp-card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}>Exam plan</h3>
            <div className="tp-stack tp-gap-12">
              {profile.candidateExamTargets.length ? profile.candidateExamTargets.map((target) => (
                <div className="tp-row-between tp-small" key={target.id}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{target.exam.name}</div>
                    <div className="tp-xs tp-faint">{target.targetExamDate ? "Target " + target.targetExamDate.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}) : "Choose a target date in Dream Book"}</div>
                  </div>
                  <span className="tp-pill tp-pill-brand">{levelLabel(target.preparationLevel)}</span>
                </div>
              )) : <p className="tp-small tp-muted">No exam added yet.</p>}
            </div>
            <Link className="tp-btn tp-btn-soft tp-btn-sm tp-btn-block tp-mt-16" href="/app/dream-book">Change exams and levels</Link>
          </section>

          <section className="tp-card tp-card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>Account & privacy</h3>
            <Link className="tp-btn tp-btn-soft tp-btn-sm tp-mb-16" href="/app/subscriptions">Manage subscription & payments</Link>
            <div className="tp-stack tp-gap-8">
              <div className="tp-row-between tp-small"><span className="tp-muted">Consent version</span><span style={{ fontWeight: 600 }}>{profile.accountConsent?.acceptedAt ? formatDate(profile.accountConsent.acceptedAt, { day: "numeric", month: "short", year: "numeric" }) : "—"}</span></div>
              <div className="tp-row-between tp-small"><span className="tp-muted">Subscription</span><span style={{ fontWeight: 600 }}>{monthly ? `${planForCode(profile.subscription?.plan).name} · until ${formatDate(profile.subscription!.endsAt!, { day: "numeric", month: "short", year: "numeric" })}` : expired ? "Expired" : "Free"}</span></div>
              <div className="tp-row-between tp-small"><span className="tp-muted">Daily revision target</span><span style={{ fontWeight: 600 }}>{profile.dailyStudyMinutes ?? 45} min/day</span></div>
            </div>
            <div className="tp-row tp-gap-8 tp-mt-16 tp-wrap">
              <Link className="tp-btn tp-btn-ghost tp-btn-sm" href="/app/settings/privacy">Privacy notice</Link>
            </div>
          </section>

        </aside>
      </div>
      {children}
    </>
  );
}
