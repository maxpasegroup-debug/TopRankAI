"use client";
import Link from "next/link";
import { activityPrices } from "@/shared/activity-prices";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { Icon } from "./Icon";
import { EvaMessageBar } from "./app/EvaMessageBar";
import { supportPrompts } from "@/shared/support-prompts";
import { TeamReply } from "./TeamReply";
import { chronological, eventId, mergeConversation, type FeedbackMessage } from "@/shared/learner-feedback";

export function EvaSupport() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setOpen(new URLSearchParams(location.search).get("evaSupport") === "open");
  }, [path]);
  if (
    /^\/(admin|api)(\/|$)/.test(path) ||
    /^\/app\/(brain\/games\/|exams\/.*\/take)/.test(path)
  )
    return null;
  function close() {
    setOpen(false);
    launcher.current?.focus();
  }
  return (
    <aside className="eva-help" aria-label="EVA Support">
      {open && <SupportPanel close={close} />}
      <button
        className="eva-help-launch"
        ref={launcher}
        type="button"
        aria-label={open ? "Close EVA Support" : "Open EVA Support"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? (
          <Icon name="chevron-down" />
        ) : (
          <EvaPortrait decorative mood="curious" />
        )}
      </button>
    </aside>
  );
}
type History = {
  messages: FeedbackMessage[];
  paid: boolean;
  included?:boolean;
  signedIn: boolean;
  hasOlder: boolean;
  cutoff: string;
};
function SupportPanel({ close }: { close: () => void }) {
  const router = useRouter();
  const [data, setData] = useState<History | null>(null),
    [pending, setPending] = useState<string | null>(null),
    [draft, setDraft] = useState(""),
    [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0);
  const key = useRef(""),
    sending = useRef(false),
    log = useRef<HTMLDivElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const atBottom = useRef(true);
  const [newReply, setNewReply] = useState(false);
  const latestEvent = useRef<FeedbackMessage | undefined>(undefined);
  const messages = data?.messages ?? [];
  const questions = new Set(messages.filter(row => !row.replyAt).map(row => row.id));
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    let live = true,
      sequence = 0;
    async function refresh() {
      if (document.hidden || sending.current) return;
      const latest = ++sequence;
      try {
        const res = await fetch("/api/eva/support", { cache: "no-store" });
        if (!res.ok) throw Error();
        const page: History = await res.json();
        if (live && !sending.current && latest === sequence)
          setData((prev) => {
            if (!prev || prev.signedIn !== page.signedIn) return page;
            const messages = mergeConversation(prev.messages, page.messages, page.cutoff);
            return { ...page, messages, hasOlder: page.hasOlder && prev.hasOlder };
          });
      } catch {
        if (live) setError("EVA couldn’t load this conversation. Try again.");
      }
    }
    void refresh();
    const timer = setInterval(refresh, 8000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [reload]);
  useEffect(() => {
    if (!data) return;
    const last = data.messages.slice().reverse().find(row => row.replyAt);
    if (log.current && atBottom.current) {
      log.current.scrollTop = log.current.scrollHeight;
      setNewReply(false);
    } else if (last && latestEvent.current && chronological(last, latestEvent.current) > 0) {
      setNewReply(true);
    }
    latestEvent.current = data.messages.at(-1);
  }, [data, pending]);
  async function older() {
    if (!data?.messages.length || busy) return;
    setBusy(true);
    try {
      const res = await fetch(
        "/api/eva/support?before=" + encodeURIComponent(eventId(data.messages[0])),
      );
      if (!res.ok) throw Error();
      const page: History = await res.json();
      atBottom.current = false;
      setData(
        (prev) =>
          prev && {
            ...prev,
            messages: mergeConversation(prev.messages, page.messages, page.cutoff),
            hasOlder: page.hasOlder,
          },
      );
    } catch {
      setError("Earlier messages couldn’t be loaded.");
    } finally {
      setBusy(false);
    }
  }
  async function send(message: string) {
    if ((!message.trim() && !file) || !data || busy || sending.current) return;
    sending.current = true;
    atBottom.current = true;
    setPending(message.trim());
    setBusy(true);
    setError("");
    const body = new FormData();
    key.current ||= crypto.randomUUID();
    body.set("requestKey", key.current);
    body.set("category", "EVA_SUPPORT");
    if (data.paid && !data.included) body.set("replyPrice", String(activityPrices.eva));
    body.set("message", message.trim());
    if (file) body.append("images", file);
    try {
      const res = await fetch("/api/eva/support", { method: "POST", body });
      const result = await res.json();
      if (!res.ok || !result.entry) {
        setError(result.message || "Your message couldn’t be sent.");
        return;
      }
      setData(
        (prev) =>
          prev && {
            ...prev,
            messages: mergeConversation(prev.messages, [result.entry], prev.cutoff),
          },
      );
      atBottom.current = true;
      if (result.entry.creditsSpent) router.refresh();
      setDraft("");
      setFile(null);
      key.current = "";
    } catch {
      setError("Connection interrupted. Try sending your message again.");
    } finally {
      setBusy(false);
      setPending(null);
      sending.current = false;
    }
  }
  function edit(text: string) {
    key.current = "";
    setDraft(text.slice(0, 2000));
    setError("");
  }
  return (
    <section
      id="eva-help-panel"
      className="eva-help-panel"
      aria-label="Chat with EVA Support"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <header>
        <EvaPortrait decorative mood="listening" />
        <div>
          <h2 ref={heading} tabIndex={-1}>
            EVA Support
          </h2>
          <small>
            {data?.paid ? (
              <Link href="/app/eva" onClick={close}>Ask study EVA</Link>
            ) : data?.signedIn ? "Free support" : data ? "Chat saved in this browser" : "TopRank help team"}
            {data && <span className="eva-history-limit"> · Last 7 days</span>}
          </small>
        </div>
        <button type="button" onClick={close} aria-label="Close chat">
          <Icon name="x" />
        </button>
      </header>
      <div
        className="eva-help-log"
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 45;
          if (atBottom.current) setNewReply(false);
        }}
        role="log"
        tabIndex={0}
        aria-label="EVA Support conversation"
        aria-live="polite"
      >
        {data?.hasOlder && (
          <button type="button" disabled={busy} onClick={older}>
            Earlier messages
          </button>
        )}
        <p className="eva-help-bubble">
          Hello, EVA here 👋 What can I help you with?
        </p>
        {messages.map((row) => row.replyAt ? (
          <TeamReply key={eventId(row)} row={row} originalVisible={questions.has(row.id)} />
        ) : (
          <div className="eva-help-turn" key={row.id}>
            <div className="eva-help-mine" id={"question-" + row.id} tabIndex={-1}>
              {row.message}
              {row.images.map((img) => (
                <a
                  key={img.id}
                  href={"/api/student/feedback/images/" + img.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    alt="Attached screenshot"
                    src={"/api/student/feedback/images/" + img.id}
                  />
                </a>
              ))}
            </div>
            {row.autoReply && (
              <div className="eva-help-bubble">
                <p>{row.autoReply}</p>
                {!!row.creditsSpent && <small>EVA AI · {row.creditsSpent} credit used</small>}
              </div>
            )}
          </div>
        ))}
        {pending !== null && (
          <div className="eva-help-turn">
            {pending && data?.messages.at(-1)?.message !== pending && (
              <div className="eva-help-mine">{pending}</div>
            )}
            <p className="eva-help-bubble" role="status">EVA is typing…</p>
          </div>
        )}
        {data && !data.messages.length && pending === null && (
          <div className="eva-help-prompts">
            {supportPrompts.map((prompt) => (
              <button
                key={prompt}
                disabled={busy}
                onClick={() => {
                  key.current = "";
                  void send(prompt);
                }}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>
      {newReply && <button className="eva-new-reply" type="button" onClick={() => {
        if (log.current) log.current.scrollTop = log.current.scrollHeight;
        setNewReply(false);
      }}>New team reply <Icon name="chevron-down" size={16} /></button>}
      {error && (
        <div role="alert">
          {error}{" "}
          {!data && (
            <button
              onClick={() => {
                setError("");
                setReload((n) => n + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        {file && (
          <button
            type="button"
            onClick={() => {
              key.current = "";
              setFile(null);
            }}
            aria-label={"Remove " + file.name}
          >
            {file.name} ×
          </button>
        )}
        {data?.paid && (
          <small className="eva-support-price" id="eva-support-price">
            {data.included ? "Chat included under fair use · Team replies are free" : <>AI reply · {activityPrices.eva} credit &nbsp;·&nbsp; Team replies are free</>}
          </small>
        )}
        <EvaMessageBar
          mode="support"
          attached={!!file}
          disabled={!data || busy}
          value={pending === null ? draft : ""}
          onChange={edit}
          tools={data?.paid ? {
            accept: "image/png,image/jpeg,image/webp",
            onText: (s) => edit((draft + " " + s).trim()),
            onError: setError,
            onFile: (f) => {
              if (f.size > 5 * 1024 * 1024) {
                setError("Choose an image up to 5 MB.");
                return;
              }
              key.current = "";
              setFile(f);
            },
          } : undefined}
        />
      </form>
    </section>
  );
}
