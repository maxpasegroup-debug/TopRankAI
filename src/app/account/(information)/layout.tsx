import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { signedInDestination } from "@/components/platform/session-navigation";
import { ThemeCycle } from "@/components/platform/ThemeCycle";

export default async function AccountInformationLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser(true);
  if (!user) redirect("/login");
  return (
    <div className="mx-auto w-full max-w-page">
      <header className="flex items-center justify-between border-b border-line px-6 py-3">
        <Link className="tp-text-link" href={signedInDestination(user)}>Back to my account</Link>
        <ThemeCycle />
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
