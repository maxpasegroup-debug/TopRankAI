"use client";
import { useActionState } from "react";
import { PasswordInput } from "../auth/PasswordInput";
import { changeOwnPassword } from "@/server/actions/change-password";
export function PasswordSettings({ email }: { email: string }) {
  const [message, action, busy] = useActionState(changeOwnPassword, "");
  return (
    <section className="tp-card tp-card-pad tp-stack tp-gap-14">
      <h2>Change password</h2>
      <form action={action} className="tp-stack tp-gap-14">
        <label className="tp-field">
          New password
          <PasswordInput
            className="tp-input"
            name="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </label>
        <label className="tp-field">
          Confirm new password
          <PasswordInput
            className="tp-input"
            name="confirm"
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
          />
        </label>
        <p className="tp-small tp-muted">
          We’ll notify {email} when you change your password.
        </p>
        <button className="tp-btn" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
