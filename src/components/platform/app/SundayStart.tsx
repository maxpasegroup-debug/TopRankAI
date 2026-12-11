"use client";
import { activityPrices } from "@/shared/activity-prices";
import { useActionState } from "react";
import { openSunday } from "@/server/actions/weekly-exam";
export function SundayStart({ day, paid = false }: { day: string; paid?: boolean }) {
  const [message, action, busy] = useActionState(openSunday, "");
  return (
    <form action={action}>
      <input type="hidden" name="day" value={day} />
      <button disabled={busy} className="tp-btn">
        {busy ? "Opening Ranking Test…" : paid ? "Start Ranking Test" : "Start Ranking Test · " + activityPrices.exam + " credits"}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
