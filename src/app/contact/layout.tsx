import { PublicShell } from "@/components/platform/PublicShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PublicShell path="/contact" className="tp-contact-page">{children}</PublicShell>;
}
