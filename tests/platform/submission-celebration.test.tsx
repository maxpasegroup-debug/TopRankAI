import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SubmissionCelebration } from "@/components/platform/app/TimerNotice";

describe("EVA automatic submission", () => {
  it("shows only the happy confirmation before the practice review", () => {
    const html = renderToStaticMarkup(
      <SubmissionCelebration practiceVoice={false}>
        <section>Practice score</section>
        <ol><li>Review your answers</li></ol>
      </SubmissionCelebration>,
    );
    expect(html).toContain('data-state="success"');
    expect(html).toContain("Paper submitted!");
    expect(html).not.toContain("Practice score");
    expect(html).not.toContain("Review your answers");
  });

  it("does not flash the score before checking the timed submission on navigation", () => {
    const html = renderToStaticMarkup(
      <SubmissionCelebration attemptId="timed-paper">
        <section>Score after marking penalties</section>
      </SubmissionCelebration>,
    );
    expect(html).not.toContain("Score after marking penalties");
  });
});
