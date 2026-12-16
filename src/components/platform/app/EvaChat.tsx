"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { EVA, EvaPortrait } from "@/components/eva/eva-companion";
import { EvaInputTools } from "./EvaInputTools";
import { askEva } from "@/server/actions/eva-chat";
type Turn = { id: string; prompt: string; reply: string };
export function EvaChat({
  examId,
  threadId,
  initial,
  noteTopic,
}: {
  examId: string;
  threadId: string;
  initial: Turn[];
  noteTopic?: string;
}) {
  const [turns, setTurns] = useState(initial),
    [input, setInput] = useState(""),
    [pendingQuestion, setPendingQuestion] = useState(""),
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
    setPendingQuestion(q);
    setInput("");
    start(async () => {
      try {
        const result = await askEva({ examId, threadId: threadId === "history" ? null : threadId, requestId: id, question: q });
        if (!result.reply) {
          setInput(q);
          setError(result.error || "Try again.");
          return;
        }
        setTurns((t) =>
          t.some((x) => x.id === "eva/" + id)
            ? t
            : [...t, { id: "eva/" + id, prompt: q, reply: result.reply }],
        );
        request.current = null;
      } catch {
        setInput(q);
        setError(
          "The connection was interrupted. Retry to recover this reply.",
        );
      } finally {
        setPendingQuestion("");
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
        {!turns.length && !pendingQuestion && (
          <div className="eva-chat-welcome">
            <EVA compact state="listening" />
            <p>{noteTopic ? "What would you like to clarify about " + noteTopic + "?" : "What would you like to know about your preparation?"}</p>
          </div>
        )}
        {turns.map((t) => (
          <div key={t.id}>
            <p className="chat-question">{t.prompt}</p>
            <div className="chat-reply">
              <EvaPortrait />
              <p>{t.reply}</p>
            </div>
          </div>
        ))}
        {pendingQuestion && <p className="chat-question">{pendingQuestion}</p>}
        {sending && (
          <div className="eva-chat-welcome">
            <EVA compact state="thinking" />
            <p>EVA is reviewing your question…</p>
          </div>
        )}
      </div>
      <form
        className="eva-study-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label className="tp-sr" htmlFor="eva-message">
          Your question
        </label>
        <textarea rows={2}
          onKeyDown={e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();send(input);}}}
          id="eva-message"
          placeholder={noteTopic ? "Ask about this note…" : "Ask about your exam…"}
          value={input}
          maxLength={1000}
          disabled={sending}
          onChange={(e) => setInput(e.target.value)}
        />
        <div className="eva-help-controls"><EvaInputTools disabled={sending} accept=".txt,text/plain" onError={setError}
          onText={text=>setInput(value=>(value+" "+text).trim().slice(0,1000))}
          onFile={async file=>{try {
            if (!file.name.toLowerCase().endsWith(".txt") || file.size>4000) {setError("Choose a short .txt study note of up to 1,000 characters.");return;}
            const text=(await file.text()).trim(), combined=(input+" "+text).trim();
            if(!text || combined.length>1000){setError("Your note and question must fit in 1,000 characters.");return;}
            setInput(combined);setError("");
          } catch {setError("This note couldn’t be read.");}}}/>
        <button
          className="tp-btn"
          disabled={sending || input.trim().length < 2}
        >
          Send · 1 credit
        </button></div>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
