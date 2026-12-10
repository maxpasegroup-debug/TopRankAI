"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/platform/SiteHeader";
import { AuthIntro } from "@/components/platform/auth/AuthIntro";
import { PasswordInput } from "@/components/platform/auth/PasswordInput";

export function RecoveryForm({ reset = false }: { reset?: boolean }) {
  const [signInPath, setSignInPath] = useState("/login");
  const [token, setToken] = useState(""); const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(""); const [error, setError] = useState("");
  useEffect(() => {
    if (reset) {
      const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if (value) setToken(value);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [reset]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    if (reset && data.get("password") !== data.get("confirmation")) { setError("Passwords do not match"); setBusy(false); return; }
    try {
      const response = await fetch(reset ? "/api/auth/reset-password" : "/api/auth/recovery", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(reset ? { token, password: data.get("password") } : { email: data.get("email") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error?.message ?? "Account recovery is unavailable");
      setMessage(reset ? "Password updated. Sign in with your new password." : result.data.message);
      if (reset) { setToken(""); if (result.data.signInPath === "/login/admin") setSignInPath("/login/admin"); }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to connect"); }
    finally { setBusy(false); }
  }
  return <div className="tp-register-stage"><SiteHeader/><main id="main" className="tp-auth-main tp-auth-layout"><AuthIntro mode={reset ? "reset" : "recover"}/><section className="tp-auth-form-surface"><form className="recovery-fields" onSubmit={submit}>
    <h1 className="section-title">{reset ? "Set a new password" : "Recover your account"}</h1>
    {!reset ? <label>Email<input className="tp-input" name="email" type="email" autoComplete="email" required /></label> : <>
      {!token && !message && <p role="alert">Recovery link is missing. Request a new link.</p>}
      <label>New password<PasswordInput className="tp-input" name="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
      <label>Confirm password<PasswordInput className="tp-input" name="confirmation" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    </>}
    {error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status">{message}</p>}
    <button className="tp-btn" disabled={busy || reset && !token}>{busy ? "Please wait..." : reset ? "Update password" : "Request recovery"}</button>
    <Link className="tp-text-link" href={signInPath}>Back to sign in</Link><Link className="tp-text-link" href="/contact">Contact support</Link>
  </form></section></main></div>;
}
