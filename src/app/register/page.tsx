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

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{exam?: string}> }) {
  const user = await getCurrentUser(true);
  if (user) {
    if (user.requiresLegalConsent || user.role === "PARENT") redirect("/account/consent");
    redirect(user.role === "PLATFORM_ADMIN" ? "/admin" : "/app");
  }
  const groups = await getRegistrationOptions();
  const { exam } = await searchParams;
  const initialExam = findRegistrationExam(groups, typeof exam === "string" ? exam : undefined);

  return (
    <div className="tp-register-stage">
      <SiteHeader user={null} />

      <main className="tp-auth-main tp-auth-layout" id="main">
        <AuthIntro />
        <RegisterConversation groups={groups} currentYear={new Date().getFullYear()} initialExam={initialExam} />
      </main>

      <p className="px-[clamp(16px,4vw,34px)] pb-8 text-center text-[11.5px] text-faint">
        Self-registration is currently available for candidates aged 18 and over.
      </p>
    </div>
  );
}
