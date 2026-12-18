"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { VoiceReply } from "./VoiceReply";
import { EvaInputTools } from "./EvaInputTools";
import { deliverEvaActivity } from "@/server/actions/eva-training";
import { offerFor } from "@/shared/eva-training";

type Turn = { id: string; prompt: string; reply: string; partial?: boolean };
const starters = [
  "Explain a concept",
  "Test my knowledge",
  "Analyse my mistakes",
  "Plan today's training",
];
export function EvaWorkspace({
  name,
  apex=false,
  member,
  examId,
  threadId,
  initial,
  allowance,
  trainingOffers,
}: {
  apex?: boolean;
  trainingOffers: boolean;
  allowance?: { percent: number; reset: string } | null;
  name: string;
  member: boolean;
  examId: string;
  threadId: string;
  initial: Turn[];
}) {
  const router = useRouter();
  const [language,setLanguage]=useState("en-IN");
  const [turns, setTurns] = useState(initial);
  const [text, setText] = useState(""),
    [error, setError] = useState(""),
    [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false),
    [buying, setBuying] = useState(""),
    [dismissed, setDismissed] = useState("");
  const input = useRef<HTMLInputElement>(null),
    box = useRef<HTMLDivElement>(null);
  const running = useRef<AbortController | null>(null),
    follow = useRef(true);
  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => {
    if (box.current && follow.current)
      box.current.scrollTop = box.current.scrollHeight;
  }, [turns, busy]);
  function append(value: string) {
    const combined = (text + " " + value).trim();
    if (!value || combined.length > 1000) {
      setError("Keep your message and attachment within 1,000 characters.");
      return;
    }
    setText(combined);
    setError("");
    input.current?.focus();
  }
  async function send(question: string) {
    if (!question || running.current || buying) return;
    const controller = new AbortController();
    running.current = controller;
    follow.current = true;
    setBusy(true);
    setError("");
    setText("");
    const requestId = crypto.randomUUID(),
      id = "eva/" + requestId;
    setTurns((old) => [
      ...old,
      { id, prompt: question, reply: "", partial: true },
    ]);
    const update = (extra: Partial<Turn>) =>
      setTurns((old) => old.map((t) => (t.id === id ? { ...t, ...extra } : t)));
    let answer = "",
      finished = false;
    try {
      const body = new FormData();
      for (const [k, v] of Object.entries({
        question,
        requestId,
        threadId,
        examId,
      }))
        body.set(k, v);
      const response = await fetch("/api/eva/chat", {
        method: "POST",
        body,
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error();
      const stream = response.body.getReader(),
        decoder = new TextDecoder();
      let tail = "";
      while (true) {
        const chunk = await stream.read();
        if (chunk.done) break;
        tail += decoder.decode(chunk.value, { stream: true });
        const lines = tail.split("\n");
        tail = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.error) {
            setError(event.error);
            return;
          }
          if (event.delta) {
            answer += event.delta;
            update({ reply: answer });
          }
          if (event.done) {
            finished = true;
            update({ partial: false });
          }
        }
      }
      if (!finished) throw new Error();
      router.refresh();
    } catch {
      setError(
        controller.signal.aborted
          ? "Stopped. You can edit and resend your question."
          : "The connection closed. Reopen chat history to check the reply.",
      );
    } finally {
      if (!finished) setText(question);
      running.current = null;
      setBusy(false);
    }
  }
  const last = turns.at(-1);
  const offer =
    trainingOffers && member &&
    last &&
    last.id.startsWith("eva/") &&
    !last.partial &&
    last.id !== dismissed
      ? offerFor(last.prompt)
      : null;
  async function confirm() {
    if (!last || !offer || buying || busy) return;
    setBuying(last.id);
    setError("");
    try {
      const result = await deliverEvaActivity({
        turn: last.id,
        kind: offer.kind,
        credits: offer.credits,
        confirmed: true,
        count: offer.kind === "practice" ? offer.count : undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setDismissed(last.id);
      if (result.href) {
        router.push(result.href);
        return;
      }
      if (result.reply)
        setTurns((old) => [
          ...old,
          {
            id: "training/" + last.id,
            prompt: offer.title,
            reply: result.reply!,
          },
        ]);
      router.refresh();
    } catch {
      setError(
        "Check your chat history before retrying. The connection closed.",
      );
    } finally {
      setBuying("");
    }
  }
  return (
    <>
      <div
        className="eva-flow"
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.clientHeight - el.scrollTop < 90;
        }}
      >
        {!turns.length && (
          <div className="eva-hello">
            <EvaPortrait decorative />
            <h2>What would you like to achieve today, {name}?</h2>
            <div>
              {starters.map((s, i) => (
                <button
                  key={s}
                  onClick={() => {
                    if (i === 0) {
                      setText("Explain ");
                      input.current?.focus();
                    } else void send(s);
                  }}
                >
                  {s}
                  <span aria-hidden>↗</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn) => (
          <article key={turn.id}>
            <p className="eva-self">{turn.prompt}</p>
            {(turn.reply || (busy && turn === last)) && (
              <div className="eva-response">
                <EvaPortrait
                  decorative
                  mood={busy && last === turn ? "thinking" : undefined}
                />
                <div>
                  <p>{turn.reply || "Thinking…"}</p>
                  {apex && !turn.partial && turn.reply && <VoiceReply text={turn.reply} language={language}/> }
                  {!turn.partial && (
                    <button
                      type="button"
                      className="eva-copy"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(turn.reply);
                          setCopied(turn.id);
                        } catch {
                          setError("Select the text to copy this reply.");
                        }
                      }}
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        aria-hidden
                      >
                        <rect x="8" y="8" width="13" height="13" rx="3" />
                        <path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1" />
                      </svg>
                      {copied === turn.id ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </article>
        ))}
        {!trainingOffers && member && last && !last.partial && !busy && last.id!==dismissed &&
          ["practice","exam"].includes(offerFor(last.prompt)?.kind ?? "") && (
            <aside className="eva-offer">
              <strong>Practise in Training Arena</strong>
              <p>Choose your exam and check the credit cost before starting.</p>
              <button type="button" onClick={()=>router.push("/app/training")}>Open Training Arena</button>
              <button type="button" onClick={()=>setDismissed(last.id)}>Maybe later</button>
            </aside>
          )}
        {offer && last && (
          <aside className="eva-offer">
            <strong>{offer.title}</strong>
            {offer.kind === "exam" ? (
              <p>
                Check your exam format and confirm the price in Training Arena.
              </p>
            ) : (
              <p>
                {offer.kind === "practice" && (
                  <>
                    {" "}
                    {offer.count} questions · {offer.minutes} minutes ·{" "}
                  </>
                )}
                {offer.credits} {offer.credits === 1 ? "credit" : "credits"} on
                delivery
              </p>
            )}
            <button disabled={!!buying} onClick={confirm}>
              {buying ? "Preparing…" : offer.label}
            </button>
            <button disabled={!!buying} onClick={() => setDismissed(last.id)}>
              Maybe later
            </button>
          </aside>
        )}
      </div>
      <form
        className="eva-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text.trim());
        }}
      >
        {apex && <details className="coach-voice"><summary>Voice coaching · {language}</summary><label>Voice language <select className="tp-input" value={language} onChange={e=>setLanguage(e.target.value)}>{Object.entries({"en-IN":"English","hi-IN":"Hindi","ml-IN":"Malayalam","ta-IN":"Tamil","kn-IN":"Kannada","te-IN":"Telugu","bn-IN":"Bengali"}).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><p>Tap the mic to dictate, check the text and send it. Ask EVA to quiz you aloud one question at a time. Your browser may process dictation online. Listen uses installed voices. Chat limits apply.</p></details>}
        {error && <p role="alert">{error}</p>}
        <div className="eva-message-bar">
          <EvaInputTools language={apex?language:undefined}
            disabled={!member || busy || !!buying}
            accept=".txt,text/plain"
            onError={setError}
            onText={append}
            onFile={async (file) => {
              if (
                !file.name.toLowerCase().endsWith(".txt") ||
                file.size > 4000
              ) {
                setError("Choose a short .txt study note.");
                return;
              }
              try {
                append((await file.text()).trim().replace(/\s+/g, " "));
              } catch {
                setError("EVA couldn’t read this note.");
              }
            }}
          >
            <input
              ref={input}
              type="text"
              maxLength={1000}
              aria-label="Ask EVA"
              placeholder="Ask EVA anything about your preparation..."
              autoComplete="off"
              value={text}
              readOnly={busy}
              onChange={(e) => setText(e.target.value)}
            />
          </EvaInputTools>
          {busy ? (
            <button
              key="stop"
              type="button"
              aria-label="Stop generating"
              title="Stop generating"
              className="eva-message-send"
              onClick={(event) => {
                event.preventDefault();
                running.current?.abort();
              }}
            >
              ■
            </button>
          ) : (
            <button
              className="eva-message-send"
              aria-label="Send message"
              disabled={!text.trim() || !!buying}
              type="submit"
            >
              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12 20V4M5 11l7-7 7 7" />
              </svg>
            </button>
          )}
        </div>
        {member ? (
          <details className="eva-usage">
            <summary>
              Chat included in your plan. <u>Fair-use limits apply.</u> Training
              activities may use credits.
            </summary>
            <p>
              {allowance && (
                <strong>
                  About {allowance.percent}% left until {allowance.reset}.{" "}
                </strong>
              )}
              Study chat and AI support share one allowance. Longer requests can
              use more. At the limit, AI pauses without spending your training
              credits. Quick support and team replies remain available.
            </p>
          </details>
        ) : (
          <small>
            Free guidance and support. Activate Standard or Pro for personalised
            AI chat.
          </small>
        )}
      </form>
    </>
  );
}
