import { redirectSignedInVisitor } from "@/components/platform/PublicShell";
import { RecoveryForm } from "@/components/account/RecoveryForm";

export default async function Page() {
  await redirectSignedInVisitor();
  return <RecoveryForm />;
}
