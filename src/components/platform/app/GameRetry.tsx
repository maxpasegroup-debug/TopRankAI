"use client";

import { useActionState } from "react";
import { retryGame } from "@/server/actions/brain-games";
import { activityPrices } from "@/shared/activity-prices";
import { Icon } from "../Icon";

export function GameRetry({ day, game, attempt }: { day: string; game: string; attempt: number }) {
  const [error, action, busy] = useActionState(retryGame, "");
  return (
    <form action={action}>
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="game" value={game} />
      <input type="hidden" name="attempt" value={attempt} />
      <input type="hidden" name="price" value={activityPrices.game} />
      <button className="arcade-primary" disabled={busy}>
        <Icon name="refresh" size={16} />
        {busy ? "Opening…" : `Retry · ${activityPrices.game} credit`}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
