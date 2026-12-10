import Link from "next/link";
import { requireStudyUser } from "@/server/platform/study-access";
import { getSiaGuidance } from "@/server/sia/service";
import { EVA } from "@/components/eva/eva-companion";
export const metadata = { title: "Ask EVA" };
export default async function Page() {
  const user = await requireStudyUser(),
    advice = await getSiaGuidance(user);
  return (
    <section className="studio-panel studio-mentor">
      <EVA state="listening" />
      <div>
        <h1>Ask EVA</h1>
        <p>What should I work on next?</p>
        <h2>Your next step</h2>
        <p>{advice.suggestion}</p>
        <p>For your platform rank, take my shared exam on Sunday. Each correct answer earns one point and tied scores share a place. <Link href="/app/rank">View Sunday exam</Link></p>
        <div>
          <Link
            className="tp-btn"
            href={
              advice.href === "/onboarding"
                ? "/app/dream-book"
                : advice.href === "/home"
                  ? "/app/training"
                  : advice.href
            }
          >
            Open next step →
          </Link>
        </div>
      </div>
    </section>
  );
}
