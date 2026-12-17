"use client";

/* eslint-disable @next/next/no-img-element -- Drafts use blob URLs and sent screenshots require the learner's session. */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import { TeamReply } from "../TeamReply";
import { eventId, mergeConversation, feedbackCategories, feedbackCopy, maxFeedbackImages, maxFeedbackImageBytes, type FeedbackCategory, type FeedbackHistory } from "@/shared/learner-feedback";

const moods = { EVA_SUPPORT: "listening", FEEDBACK: "success", BUG_REPORT: "listening", SUGGESTION: "curious" } as const;
const icons = { EVA_SUPPORT: "message", FEEDBACK: "message", BUG_REPORT: "flag", SUGGESTION: "spark" } as const;
const timestamp = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
type Preview = { src: string; label: string };
type DraftImage = Preview & { file: File };

function ImagePreview({ image, close }: { image: Preview; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={dialog} className="feedback-lightbox" aria-label="Image preview" onCancel={close}
    onClick={event => { if (event.target === dialog.current) close(); }}>
    <div><button type="button" aria-label="Close image preview" onClick={close} autoFocus><Icon name="x" /></button>
      <img src={image.src} alt={image.label} /></div>
  </dialog>;
}

export function LearnerFeedback({ initial }: { initial: FeedbackHistory }) {
  const router = useRouter();
  const [history, setHistory] = useState(initial);
  const questions = new Set(history.messages.filter(row => !row.replyAt).map(row => row.id));
  const [category, setCategory] = useState<FeedbackCategory>("FEEDBACK");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<DraftImage[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const earlierHeight = useRef<number | null>(null);
  const urls = useRef(new Set<string>());
  const requestKey = useRef("");

  useEffect(() => {
    const current = urls.current;
    return () => current.forEach(url => URL.revokeObjectURL(url));
  }, []);
  useLayoutEffect(() => {
    const node = thread.current;
    if (!node) return;
    if (earlierHeight.current === null) node.scrollTop = node.scrollHeight;
    else node.scrollTop += node.scrollHeight - earlierHeight.current;
    earlierHeight.current = null;
  }, [history]);

  useEffect(() => {
    let live = true;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/student/feedback", {cache:"no-store"});
        if (!response.ok || !live) return;
        const page: FeedbackHistory = await response.json();
        if (!live) return;
        setHistory(previous => {
          const messages = mergeConversation(previous.messages, page.messages);
          return JSON.stringify(messages) === JSON.stringify(previous.messages) ? previous : {...previous,messages};
        });
      } catch { /* A later refresh retries. */ }
    };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => { live = false; clearInterval(timer); window.removeEventListener("focus",refresh); };
  }, []);
  function draftChanged() { requestKey.current = ""; setError(""); }
  function release(image: DraftImage) {
    URL.revokeObjectURL(image.src);
    urls.current.delete(image.src);
  }
  function attach(added: File[]) {
    if (!added.length) return;
    if (files.length + added.length > maxFeedbackImages) { setError("You can attach up to three images per message."); return; }
    if (added.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > maxFeedbackImageBytes)) {
      setError("Choose JPG, PNG or WebP images up to 5 MB each."); return;
    }
    const next = added.map(file => {
      const src = URL.createObjectURL(file);
      urls.current.add(src);
      return { file, src, label: file.name };
    });
    setFiles([...files, ...next]);
    draftChanged();
  }
  async function older() {
    const first = history.messages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    setError("");
    try {
      const result = await fetch("/api/student/feedback?before=" + encodeURIComponent(eventId(first)), { cache: "no-store" });
      if (!result.ok) throw new Error();
      const page: FeedbackHistory = await result.json();
      earlierHeight.current = thread.current?.scrollHeight ?? 0;
      setHistory(current => ({ messages: mergeConversation(current.messages, page.messages), hasOlder: page.hasOlder }));
    } catch { setError("Earlier messages couldn’t be loaded. Please try again."); }
    finally { setLoadingOlder(false); }
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || (!message.trim() && !files.length)) return;
    sending.current = true;
    setBusy(true);
    setError("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const body = new FormData();
      body.set("requestKey", requestKey.current);
      body.set("category", category);
      body.set("message", message.trim());
      files.forEach(({ file }) => body.append("images", file));
      const response = await fetch("/api/student/feedback", { method: "POST", body });
      const receipt = await response.json();
      if (!response.ok || !receipt.entry) { setError(receipt.message || "Your message couldn’t be confirmed. Please try again."); return; }
      setHistory(current => ({ ...current, messages: mergeConversation(current.messages, [receipt.entry]) }));
      setMessage("");
      files.forEach(release);
      setFiles([]);
      requestKey.current = "";
      toast.success(feedbackCopy[category].thanks, { icon: <EvaPortrait decorative mood={moods[category]} /> });
      router.refresh();
      requestAnimationFrame(() => editor.current?.focus({ preventScroll: true }));
    } catch { setError("Your message couldn’t be confirmed. Your draft is here. Try sending it again."); }
    finally { sending.current = false; setBusy(false); }
  }
  return <section className="feedback-chat" aria-label="Conversation with the TopRank team">
    <header className="feedback-chat-head"><EvaPortrait decorative mood="listening" />
      <div><h2>TopRank team</h2><p>Your name and account email are shared with the team.</p></div><Icon name="lock" size={18} />
    </header>
    <div className="feedback-thread" ref={thread} role="region" aria-label="Conversation history" tabIndex={0}>
      {history.hasOlder ? <button className="feedback-older" type="button" disabled={loadingOlder} onClick={older}>{loadingOlder ? "Loading…" : "Show earlier messages"}</button>
        : <div className="feedback-reply"><span>EVA</span><p>What would you like to share with the team? You can send a message, a screenshot or both.</p></div>}
      {history.messages.map(entry => entry.replyAt
        ? <TeamReply key={eventId(entry)} row={entry} originalVisible={questions.has(entry.id)} />
        : <article key={entry.id} className="feedback-exchange">
        <div className="feedback-sent" id={"question-" + entry.id} tabIndex={-1}>
          <div className="feedback-meta"><strong>You</strong><span>{entry.category ? feedbackCopy[entry.category].label : entry.subject}</span></div>
          {entry.message && <p>{entry.message}</p>}
          {entry.images.length > 0 && <div className="feedback-thumbs">{entry.images.map(({ id }, i) => {
            const image = { src: "/api/student/feedback/images/" + encodeURIComponent(id), label: "Attachment " + (i + 1) };
            return <button key={id} type="button" onClick={() => setPreview(image)} aria-label={"View " + image.label.toLowerCase()}>
              <img src={image.src} alt={image.label} loading="lazy" width={96} height={72} /></button>;
          })}</div>}
          <time dateTime={entry.createdAt}>{timestamp.format(new Date(entry.createdAt))} IST</time>
        </div>
        {entry.category && <div className="feedback-reply"><span>EVA</span><p>{feedbackCopy[entry.category].thanks}</p></div>}
      </article>)}
    </div>
    <form className="feedback-compose" onSubmit={send}>
      <div className="feedback-topics" role="group" aria-label="Message type">{feedbackCategories.map(kind =>
        <button type="button" disabled={busy} key={kind} aria-pressed={kind === category} onClick={() => { setCategory(kind); draftChanged(); }}>
          <Icon name={icons[kind]} size={15} />{feedbackCopy[kind].label}
        </button>)}</div>
      <div className="feedback-input">
        {files.length > 0 && <div className="feedback-thumbs feedback-drafts">{files.map(image => <div key={image.src}>
          <button type="button" aria-label={"Preview " + image.label} onClick={() => setPreview(image)}><img src={image.src} alt={image.label} width={80} height={60} /></button>
          <button type="button" className="feedback-remove" disabled={busy} aria-label={"Remove " + image.label} onClick={() => {
            release(image); setFiles(files.filter(item => item !== image)); draftChanged();
          }}><Icon name="x" size={14} /></button></div>)}</div>}
        <div className="feedback-controls">
          <input ref={picker} id="feedback-images" type="file" hidden multiple accept="image/jpeg,image/png,image/webp"
            onChange={e => { attach(Array.from(e.target.files || [])); e.target.value = ""; }} />
          <button className="feedback-attach" type="button" title="Attach images" aria-label="Attach images" disabled={busy || files.length >= maxFeedbackImages}
            onClick={() => picker.current?.click()}><Icon name="paperclip" size={21} /></button>
          <textarea ref={editor} aria-label="Message" aria-describedby="feedback-limit" rows={1} maxLength={2000} disabled={busy} placeholder={feedbackCopy[category].prompt}
            value={message} onChange={e => { setMessage(e.target.value); draftChanged(); }}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          <button className="feedback-send" type="submit" title={busy ? "Sending…" : "Send message"} aria-label={busy ? "Sending…" : "Send message"}
            disabled={busy || (!message.trim() && !files.length)}><Icon name="send" size={19} /></button>
        </div>
      </div>
      <small id="feedback-limit">{busy ? "Sending…" : "Up to 3 images · JPG, PNG or WebP · 5 MB each"}</small>
      {error && <p className="feedback-error" role="alert">{error}</p>}
    </form>
    {preview && <ImagePreview image={preview} close={() => setPreview(null)} />}
  </section>;
}
