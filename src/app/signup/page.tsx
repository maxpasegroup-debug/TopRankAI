import { redirectSignedInVisitor } from "@/components/platform/PublicShell";
import { redirect } from "next/navigation";
import { CandidateAuth } from "@/components/experience/CandidateAuth";

export const metadata = { title: "Create your candidate account | TopRank" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  if (process.env.AUTH_PIN_ENABLED !== "true") {
    const { exam } = await searchParams;
    redirect(
      typeof exam === "string" && exam
        ? "/register?exam=" + encodeURIComponent(exam)
        : "/register",
    );
  }
  await redirectSignedInVisitor();
  return <CandidateAuth mode="signup" />;
}
