import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { signedInDestination } from "./session-navigation";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export async function redirectSignedInVisitor(path = "/") {
  const user = await getCurrentUser(true);
  if (user) redirect(signedInDestination(user, path));
}

export async function PublicShell({ children, className = "", path }: { children: React.ReactNode; className?: string; path?: string }) {
  await redirectSignedInVisitor(path);
  return (
    <div className={`tp-public-site flex min-h-screen flex-col ${className}`}>
      <SiteHeader />
      <main className="tp-site-main flex-1" id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
