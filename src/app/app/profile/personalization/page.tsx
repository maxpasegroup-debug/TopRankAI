import { redirect } from "next/navigation";

export default function PersonalizationPage() {
  redirect("/app/assessment?view=preferences");
}
