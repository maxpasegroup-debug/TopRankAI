import Link from "next/link";
import { accountEmailAvailable, requiresVerifiedSignup } from "@/server/auth/recovery";
import { registrationPassword } from "@/server/auth/registration-password";
import { findRegistrationExam } from "@/shared/exam-directory";
import { AuthIntro } from "@/components/platform/auth/AuthIntro";
import { SiteHeader } from "@/components/platform/SiteHeader";
import { redirect } from "next/navigation";
import { RegisterConversation } from "@/components/platform/auth/RegisterConversation";
import { getCurrentUser } from "@/server/auth/session";
import { getRegistrationOptions } from "@/server/platform/public";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create your account",
  description: "Answer a few questions, choose your exams and start your first daily paper.",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{exam?: string; invite?: string}> }) {
  const { exam, invite } = await searchParams;
  const user = await getCurrentUser(true);
  if (user) {
    if (user.requiresLegalConsent || user.role === "PARENT") redirect("/account/consent");
    redirect(user.role === "PLATFORM_ADMIN" ? "/admin" : exam ? "/app/dream-book?goal=" + encodeURIComponent(exam) : "/app");
  }
  const verifyEmail = requiresVerifiedSignup();
  const credential = await registrationPassword();
  const emailReady = !verifyEmail || accountEmailAvailable();
  const groups = emailReady ? await getRegistrationOptions() : [];
  const initialExam = findRegistrationExam(groups, typeof exam === "string" ? exam : undefined);

  return (
    <div className="tp-register-stage student-auth">
      <SiteHeader />

      <main className="tp-auth-main tp-auth-layout tp-signup-layout" id="main">
        <AuthIntro mode="register" />
        {emailReady ? <RegisterConversation inviteCode={typeof invite === "string" && /^[A-Za-z0-9_-]{20}$/.test(invite) ? invite : undefined} verifyEmail={verifyEmail} savedCredential={credential ? {id: credential.id, email: credential.email} : null} groups={groups} currentYear={new Date().getFullYear()} initialExam={initialExam} /> :
          <section className="tp-auth-form-surface p-7">
            <h1 className="text-3xl font-semibold text-ink">Registration is temporarily unavailable</h1>
            <p className="my-5 max-w-[48ch] text-base leading-7 text-muted">Email verification is currently offline. Please try again later or contact learner support.</p>
            <div className="flex flex-wrap items-center gap-5"><Link className="tp-btn" href="/contact">Contact support</Link><Link className="tp-text-link" href="/login">Sign in to an existing account</Link></div>
          </section>}

      </main>

      <p className="px-[clamp(16px,4vw,34px)] pb-8 text-center text-[11.5px] text-faint">
        You can create your own account from age 15.
      </p>
    </div>
  );
}
