"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "../Icon";
import { PasswordInput } from "./PasswordInput";
import { toast } from "../AppToaster";
import { ResetLinkRequest } from "@/components/account/ResetLinkRequest";
import { loginAdmin } from "@/server/actions/auth";

export function AdminLoginForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"login" | "reset">("login");

  function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const toastId = toast.loading("Signing in…");
    startTransition(async () => {
      const result = await loginAdmin({
        email: String(data.get("email") ?? ""),
        password: String(data.get("password") ?? ""),
      });
      if (!result.ok) {
        toast.error(result.message, { id: toastId });
        return;
      }
      toast.success("Administrator signed in.", { id: toastId });
      router.replace(result.redirectTo);
      router.refresh();
    });
  }

  return (
    <div className="tp-stack tp-gap-16">
      <div className="tp-tabs" style={{ width: "100%" }}>
        <button type="button" className="tp-tab" data-active={mode === "login"} onClick={() => setMode("login")} style={{ flex: 1 }}>
          Administrator sign in
        </button>
        <button type="button" className="tp-tab" data-active={mode === "reset"} onClick={() => setMode("reset")} style={{ flex: 1 }}>
          Reset password
        </button>
      </div>

      {mode === "login" ? (
        <form onSubmit={signIn} className="tp-stack tp-gap-16">
          <div className="tp-field">
            <label className="tp-label" htmlFor="admin-email">Administrator email</label>
            <input id="admin-email" name="email" type="email" autoComplete="email" required className="tp-input" placeholder="admin@example.com" />
          </div>
          <div className="tp-field">
            <label className="tp-label" htmlFor="admin-password">Password</label>
            <PasswordInput id="admin-password" name="password" autoComplete="current-password" required className="tp-input" placeholder="Your administrator password" />
          </div>
          <button type="submit" className="tp-btn tp-btn-lg tp-btn-block" disabled={pending}>
            {pending ? "Signing in…" : "Open admin workspace"} {pending ? null : <Icon name="arrow-right" size={16} />}
          </button>
        </form>
      ) : (
        <ResetLinkRequest />
      )}
    </div>
  );
}
