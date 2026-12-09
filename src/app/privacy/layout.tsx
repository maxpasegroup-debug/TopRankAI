import { PublicShell } from "@/components/platform/PublicShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PublicShell path="/privacy" className="legal-reader">{children}</PublicShell>;
}
