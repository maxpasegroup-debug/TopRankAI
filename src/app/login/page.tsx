import { walletAfterLogin } from "@/shared/wallet-handoff";
import { AuthIntro } from "@/components/platform/auth/AuthIntro";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/platform/SiteHeader";
import { LoginForm } from "@/components/platform/auth/LoginForm";
import { getCurrentUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign in",
  description: "Sign in to your TopRank AI preparation workspace.",
};

export default async function LoginPage({searchParams}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const wallet = walletAfterLogin(await searchParams);
  const user = await getCurrentUser(true);
  if (user) {
    if (user.requiresLegalConsent || user.role === "PARENT") redirect("/account/consent");
    redirect(user.role === "PLATFORM_ADMIN" ? "/admin" : wallet ?? "/app");
  }

  return (
    <div className="tp-register-stage student-auth">
      <SiteHeader />

      <main className="tp-auth-main tp-auth-layout" id="main">
        <AuthIntro />
        <section
          className="tp-auth-form-surface w-full min-w-0"
          aria-labelledby="login-title"
        >
          <div className="px-4 pt-4 sm:px-5">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">Sign in</p>
            <h1
              id="login-title"
              className="text-[clamp(28px,3vw,38px)] font-bold leading-tight tracking-[-0.02em] text-ink"
            >
              Welcome back
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {wallet ? "Use the same student account as the app to continue to your wallet." : "Open your study plan, daily papers and revision queue."}
            </p>
          </div>

          <div className="px-4 pb-4 pt-4 sm:px-5">
            <LoginForm wallet={wallet} />
          </div>

          <div className="border-t border-line bg-surface-2 px-4 py-3 sm:px-5">
            <p className="text-[11.5px] leading-relaxed text-faint">
              Need help signing in? <a className="tp-link" href="/contact">Contact learner support</a>.
            </p>
          </div>
        </section>
      </main>

    </div>
  );
}
