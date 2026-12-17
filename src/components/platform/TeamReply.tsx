import type { FeedbackMessage } from "@/shared/learner-feedback";

const timestamp = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export function TeamReply({ row, originalVisible }: { row: FeedbackMessage; originalVisible: boolean }) {
  const quote = row.message || (row.images.length ? "Screenshot" : "Earlier message expired");
  const original = "question-" + row.id;
  const preview = <><strong>You</strong><span>{quote}</span></>;
  return (
    <article className="team-reply">
      <div className="team-byline"><strong>TopRank team</strong>
        {row.replyAt && <time dateTime={row.replyAt}>{timestamp.format(new Date(row.replyAt))} IST</time>}
      </div>
      {originalVisible ? (
        <button className="team-quote" type="button" aria-label={"Go to your message, " + quote}
          onClick={() => {
            const question = document.getElementById(original);
            question?.focus({ preventScroll: true });
            question?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          }}>
          {preview}
        </button>
      ) : <blockquote className="team-quote">{preview}</blockquote>}
      <p>{row.response}</p>
    </article>
  );
}
