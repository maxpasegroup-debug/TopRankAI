import { redirect } from "next/navigation";

/** Keep existing FAQ links working; answers now live on the landing page. */
export default function FaqPage() {
  redirect("/#questions");
}
