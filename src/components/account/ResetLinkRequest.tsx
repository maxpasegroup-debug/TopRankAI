"use client";
import { useState } from "react";

export function ResetLinkRequest({ email }: { email?: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email ?? String(new FormData(event.currentTarget).get("email") ?? "");
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/auth/recovery", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: address.trim() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error?.message ?? "Please try again.");
      setMessage(result.data.message);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t send the request. Please try again."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="tp-stack tp-gap-14">
    {email ? <p>Send a secure link to <strong>{email}</strong> to choose a new password.</p> :
      <label className="tp-field">Account email<input type="email" name="email" className="tp-input" autoComplete="email" required /></label>}
    <button className="tp-btn tp-btn-block" disabled={busy}>{busy ? "Requesting link…" : "Send password reset link"}</button>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </form>;
}
