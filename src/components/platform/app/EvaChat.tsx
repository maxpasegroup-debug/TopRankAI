"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { EVA } from "@/components/eva/eva-companion";
import { askEva } from "@/server/actions/eva-chat";
type Turn = { id: string; prompt: string; reply: string };
const prompts = [
  "Where do I currently stand?",
  "Am I ready to pass?",
  "What should I revise next?",
  "How did my last exam go?",
];
export function EvaChat({
  examId,
  threadId,
  initial,
}: {
  examId: string;
  threadId: string;
  initial: Turn[];
}) {
  const [turns, setTurns] = useState(initial),
    [input, setInput] = useState(""),
    [error, setError] = useState(""),
    [sending, start] = useTransition();
  const request = useRef<{ question: string; id: string } | null>(null),
    busy = useRef(false),
    log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, sending]);
  function send(text: string) {
    const q = text.trim();
    if (busy.current || q.length < 2) return;
    if (request.current?.question !== q)
      request.current = { question: q, id: crypto.randomUUID() };
    const id = request.current.id;
    busy.current = true;
    setError("");
    if (!new URLSearchParams(location.search).has("chat")) window.history.replaceState(null, "", "/app/eva?chat=" + encodeURIComponent(threadId));
    setInput(q);
    start(async () => {
      try {
        const result = await askEva({ examId, threadId: threadId === "history" ? null : threadId, requestId: id, question: q });
        if (!result.reply) {
          setError(result.error || "Try again.");
          return;
        }
        setTurns((t) =>
          t.some((x) => x.id === "eva/" + id)
            ? t
            : [...t, { id: "eva/" + id, prompt: q, reply: result.reply }],
        );
        request.current = null;
        setInput("");
      } catch {
        setError(
          "The connection was interrupted. Retry to recover this reply.",
        );
      } finally {
        busy.current = false;
      }
    });
  }
  return (
    <>
      <div
        className="eva-chat-log"
        role="log"
        aria-label="Conversation with EVA"
        ref={log}
      >
        {!turns.length && (
          <div className="eva-chat-welcome">
            <EVA compact state="listening" />
            <p>What would you like to know about your preparation?</p>
          </div>
        )}
        {turns.map((t) => (
          <div key={t.id}>
            <p className="chat-question">{t.prompt}</p>
            <p className="chat-reply">
              <strong>EVA</strong>
              {t.reply}
            </p>
          </div>
        ))}
        {sending && <p className="chat-question">{input}</p>}
        {sending && (
          <div className="eva-chat-welcome">
            <EVA compact state="thinking" />
            <p>EVA is reviewing your question…</p>
          </div>
        )}
      </div>
      <div className="chat-prompts">
        {prompts.map((p) => (
          <button disabled={sending} key={p} onClick={() => send(p)}>
            {p}
          </button>
        ))}
      </div>
      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label className="tp-sr" htmlFor="eva-message">
          Your question
        </label>
        <input
          id="eva-message"
          placeholder="Ask about your exam…"
          value={input}
          maxLength={1000}
          disabled={sending}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          className="tp-btn"
          disabled={sending || input.trim().length < 2}
        >
          Send · 1 credit
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
