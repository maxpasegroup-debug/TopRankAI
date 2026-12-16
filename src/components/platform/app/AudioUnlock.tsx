"use client";
import { EvaPortrait } from "@/components/eva/eva-companion";

import { useActionState, useRef } from "react";
import { unlockAudioPass } from "@/server/actions/audio-pass";
import { activityPrices } from "@/shared/activity-prices";
import { Icon } from "../Icon";

export function AudioUnlock({ empty }: { empty: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, action, pending] = useActionState(unlockAudioPass, "");
  return <>
    <button type="button" className="audio-cta" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
      Unlock Audio Library <Icon name="arrow-right" size={16}/>
    </button>
    <dialog ref={ref} className="audio-unlock-dialog" aria-labelledby="audio-unlock-title" onCancel={event => { if (pending) event.preventDefault(); }}>
      <header><EvaPortrait decorative mood={pending ? "thinking" : "curious"} />
        <button type="button" aria-label="Close audio pass confirmation" disabled={pending} onClick={() => ref.current?.close()}><Icon name="x"/></button>
      </header>
      <h2 id="audio-unlock-title">Unlock Brain Audio Library?</h2>
      <p>Spend {activityPrices.audioMonth} credits for one month of access, starting today. Playback requires active Pro membership. You choose when to renew.</p>
      {empty && <p className="audio-empty-note">There are no recordings yet. Unlocking now starts your month and spends the full {activityPrices.audioMonth} credits.</p>}
      <form action={action}>
        <input name="price" type="hidden" value={activityPrices.audioMonth} />
        {error && <p role="alert">{error}</p>}
        <button disabled={pending} className="tp-btn">{pending ? "Unlocking…" : "Spend " + activityPrices.audioMonth + " credits and unlock"}</button>
      </form>
    </dialog>
  </>;
}
