"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { readRegistrationDraft, clearRegistrationDraft } from "./registration-draft";
import { Icon } from "@/components/platform/Icon";
import { PasswordInput } from "@/components/platform/auth/PasswordInput";
import { toast } from "@/components/platform/AppToaster";
import { forgetRegistrationPassword, loginUser } from "@/server/actions/auth";

export function LoginForm({ wallet }: {wallet?: string}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => { setHasDraft(Boolean(readRegistrationDraft())); }, []);

  function onSubmit(formData: FormData) {
    setError("");
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const toastId = toast.loading("Signing you in…");
    startTransition(async () => {
      try {
        const result = await loginUser({ email, password });
        if (!result.ok) {
          setError(result.message);
          toast.error(result.message, { id: toastId });
          return;
        }
        toast.success("Signed in.", { id: toastId });
        if (readRegistrationDraft()?.email.trim().toLowerCase() === email.toLowerCase()) clearRegistrationDraft();
        if (wallet && result.redirectTo === "/app") {
          // Load with the newly issued website cookie, even if a signed-out page was prefetched.
          window.location.replace(wallet);
          return;
        }
        router.replace(result.redirectTo);
        router.refresh();
      } catch {
        setError("We couldn’t connect. Please try signing in again.");
        toast.error("Unable to sign in. Please try again.", { id: toastId });
      }
    });
  }

  return (
    <form action={onSubmit} aria-busy={pending} aria-describedby={error ? "login-error" : undefined} onChange={() => setError("")} className="tp-stack tp-gap-16">
      {hasDraft && <div className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
        <p>You have an unfinished registration.</p>
        <div className="mt-1 flex flex-wrap gap-x-4">
          <Link href="/register" className="tp-link">Continue where you left off</Link>
          <button type="button" className="underline" disabled={pending} onClick={() => startTransition(async () => {
            try { await forgetRegistrationPassword(); clearRegistrationDraft(); setHasDraft(false); }
            catch { setError("Could not discard the draft. Please try again."); }
          })}>Discard saved answers</button>
        </div>
      </div>}
      <div className="tp-field">
        <label className="tp-label" htmlFor="email">Email address</label>
        <input className="tp-input" id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </div>

      <div className="tp-field">
        <label className="tp-label" htmlFor="password">Password</label>
        <PasswordInput
          className="tp-input"
          id="password"
          name="password"
          autoComplete="current-password"
          required
          placeholder="Your password"
        />
      </div>

      <Link className="tp-recovery-link tp-link" href="/recover-account">Forgot your password?</Link>
      {error ? <p id="login-error" className="tp-form-error" role="alert">{error}</p> : null}
      <button className="tp-btn tp-btn-lg tp-btn-block" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"} {pending ? null : <Icon name="arrow-right" size={16} />}
      </button>

      <p className="tp-small tp-muted tp-center">
        New to TopRank? <Link className="tp-link" href="/register">Create an account</Link>
      </p>
    </form>
  );
}
