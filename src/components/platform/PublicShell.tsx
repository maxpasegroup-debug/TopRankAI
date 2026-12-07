import { getCurrentUser } from "@/server/auth/session";
import { RevealProvider } from "./RevealProvider";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export async function getViewer() {
  try {
    const user = await getCurrentUser(true);
    return user ? { role: user.role as string, requiresLegalConsent: user.requiresLegalConsent } : null;
  } catch {
    return null;
  }
}

export async function PublicShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const viewer = await getViewer();
  return (
    <div className={`tp-public-site flex min-h-screen flex-col ${className}`}>
      <SiteHeader user={viewer} />
      <main className="tp-site-main flex-1" id="main">
        {children}
      </main>
      <SiteFooter />
      <RevealProvider />
    </div>
  );
}
