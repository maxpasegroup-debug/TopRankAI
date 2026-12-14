"use client";

import { useRef, useState, type FormEvent } from "react";
import { feedbackCategories, feedbackCopy, maxFeedbackImages, maxFeedbackImageBytes, type FeedbackCategory } from "@/shared/learner-feedback";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { toast } from "../AppToaster";

const moods = { FEEDBACK: "success", BUG_REPORT: "listening", SUGGESTION: "curious" } as const;

export function LearnerFeedback() {
  const [category, setCategory] = useState<FeedbackCategory>("FEEDBACK");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const requestKey = useRef("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    if (!message.trim() && !files.length) { setError("Add a message or an image to send."); return; }
    sending.current = true;
    setBusy(true);
    setError("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const body = new FormData();
      body.set("requestKey", requestKey.current);
      body.set("category", category);
      body.set("message", message.trim());
      files.forEach(file => body.append("images", file));
      const response = await fetch("/api/student/feedback", { method: "POST", body });
      const receipt = await response.json();
      if (!response.ok || !receipt.received) { setError(receipt.message || "Your message couldn’t be confirmed. Please try again."); return; }
      setMessage("");
      setFiles([]);
      if (picker.current) picker.current.value = "";
      requestKey.current = "";
      toast.success(feedbackCopy[category].thanks, { icon: <EvaPortrait decorative mood={moods[category]} /> });
    } catch {
      setError("Your message couldn’t be confirmed. Your draft is here. Try sending it again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return <section id="feedback" className="studio-panel feedback-form" aria-labelledby="feedback-heading">
    <h2 id="feedback-heading">Feedback &amp; suggestions</h2>
    <form onSubmit={send} className="studio-form">
      <fieldset disabled={busy}><legend>What would you like to share?</legend>
        <div className="feedback-kinds">{feedbackCategories.map(kind =>
          <label key={kind}><input type="radio" name="feedback-category" value={kind} checked={category === kind}
            onChange={() => { setCategory(kind); requestKey.current = ""; setError(""); }} />{feedbackCopy[kind].label}</label>)}</div>
      </fieldset>
      <label htmlFor="feedback-message">{feedbackCopy[category].prompt}</label>
      <textarea className="tp-input" id="feedback-message" rows={4} maxLength={2000} value={message} disabled={busy}
        onChange={event => { setMessage(event.target.value); requestKey.current = ""; setError(""); }} />
      <label htmlFor="feedback-images">Attach images</label>
      <small id="feedback-file-help">Send text, images or both. Up to three JPG, PNG or WebP files, 5 MB each.</small>
      <input ref={picker} id="feedback-images" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy} aria-describedby="feedback-file-help"
        onChange={event => {
          const added = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length + added.length > maxFeedbackImages || added.some(file => !file.size || file.size > maxFeedbackImageBytes)) {
            setError("Choose up to three images, 5 MB each."); return;
          }
          setFiles([...files, ...added]); requestKey.current = ""; setError("");
        }} />
      {files.length > 0 && <ul className="feedback-file-list">{files.map((file, i) => <li key={i}>{file.name}
        <button type="button" disabled={busy} aria-label={"Remove " + file.name} onClick={() => {setFiles(files.filter((_, index) => index !== i)); requestKey.current = ""; setError("");}}>Remove</button></li>)}</ul>}
      <small>The TopRank team will see your name, account email and submission.</small>
      {error && <p role="alert">{error}</p>}
      <button className="tp-btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send " + feedbackCopy[category].label.toLowerCase()}</button>
    </form>
  </section>;
}
