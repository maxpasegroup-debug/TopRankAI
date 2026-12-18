"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { Policy } from "@/server/ai/eva-policy";
import styles from "./Budget.module.css";

export function BudgetActions({ defaults }: { defaults: Policy }) {
  const { pending } = useFormStatus();
  const [restored, setRestored] = useState(false);

  function restore(form: HTMLFormElement) {
    // Native form.reset() would restore the last saved overrides.
    for (const [name, value] of Object.entries(defaults)) {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof RadioNodeList) {
        field.value = String(value);
      }
    }
    setRestored(true);
  }

  return (
    <div className={styles.actions}>
      <button className="tp-btn" type="submit" disabled={pending}
        onClick={e => { if (e.currentTarget.form?.checkValidity()) setRestored(false); }}>
        {pending ? "Saving…" : "Save budget settings"}
      </button>
      <button className="tp-btn tp-btn-ghost" type="button" disabled={pending}
        onClick={e => restore(e.currentTarget.form!)}>
        Reset to defaults
      </button>
      {restored && <p role="status">Defaults loaded. Review the limits and routing, then save to apply them.</p>}
    </div>
  );
}
