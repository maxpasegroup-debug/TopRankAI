"use client";
import { rankingPractice } from "@/shared/sunday-exam";
import { useActionState } from "react";
import { openSunday } from "@/server/actions/weekly-exam";
export function SundayStart({ day }: { day: string }) {
  const [message, action, busy] = useActionState(openSunday, "");
  return (
    <form action={action}>
      <input type="hidden" name="day" value={day} />
      <button disabled={busy} className="tp-btn">
        Start {day === rankingPractice ? "practice" : "Sunday"} exam · 5 credits
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
