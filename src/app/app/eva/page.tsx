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
        <small>Rule-based guidance from your saved activity.</small>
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
