import { PublicShell } from "@/components/platform/PublicShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PublicShell path="/terms" className="legal-reader">{children}</PublicShell>;
}
