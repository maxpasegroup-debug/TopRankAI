import { redirectSignedInVisitor } from "@/components/platform/PublicShell";
import { redirect } from "next/navigation";

/** Keep existing FAQ links working; answers now live on the landing page. */
export default async function FaqPage() {
  await redirectSignedInVisitor();
  redirect("/#questions");
}
