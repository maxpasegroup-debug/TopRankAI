"use client";
import { useActionState } from "react";
type Action = (previous: string, data: FormData) => Promise<string>;
export function OpsAction({
  action,
  children,
}: {
  action: Action;
  children: React.ReactNode;
}) {
  const [message, send, busy] = useActionState(action, "");
  return (
    <form action={send} className="ops-form">
      <fieldset disabled={busy}>{children}</fieldset>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
