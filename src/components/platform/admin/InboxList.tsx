"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeInbox } from "@/server/actions/read-feedback";
import { feedbackCopy, type FeedbackCategory } from "@/shared/learner-feedback";
import { confirmAction, toast } from "../AppToaster";
import { Icon } from "../Icon";
import { FeedbackMessage, type InboxItem } from "./FeedbackMessage";

export function InboxList({ items, kind, cleared, count, through }: {
  items: InboxItem[]; kind?: FeedbackCategory; cleared: boolean; count: number; through: string;
}) {
  const [selecting, setSelecting] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [busy, start] = useTransition();
  const router = useRouter();
  const selected = items.filter(item => ids.includes(item.id)).map(item => item.id);
  const allShown = selected.length === items.length;
  const verb = cleared ? "Restore" : "Clear";

  async function apply(all: boolean) {
    const n = all ? count : selected.length;
    if (busy || !n) return;
    const filter = kind ? " in “" + feedbackCopy[kind].label + "”" : "";
    const accepted = await confirmAction({
      title: verb + " " + (all ? "all " : "") + n + (all ? "" : " selected") + (n === 1 ? " message" : " messages") + filter + "?",
      description: cleared ? "These messages will return to the team inbox." :
        "Moves these messages to Cleared for the whole team. Learners keep their conversation. You can restore the messages later.",
      confirmLabel: verb + (all ? " all" : " selected"),
      tone: cleared ? "default" : "danger",
    });
    if (!accepted) return;
    start(async () => {
      try {
        const changed = await changeInbox({ category: kind, restore: cleared,
          selection: all ? { mode: "all", through } : { mode: "selected", ids: selected } });
        setIds([]);
        setSelecting(false);
        toast.success(changed + (changed === 1 ? " message" : " messages") + (cleared ? " restored." : " cleared."));
        router.refresh();
      } catch {
        toast.error("The inbox couldn’t be updated. Please try again.");
      }
    });
  }
  return <>
    <div className="inbox-controls" role="group" aria-label="Manage messages">
      <span>{selecting ? selected.length + " selected" : count + (count === 1 ? " message" : " messages")}</span>
      <button type="button" disabled={busy} aria-pressed={selecting}
        onClick={() => { setSelecting(!selecting); setIds([]); }}>
        <Icon name={selecting ? "x" : "check-square"} size={16} /> {selecting ? "Cancel" : "Select"}
      </button>
      {selecting && <button type="button" disabled={busy} onClick={() => setIds(allShown ? [] : items.map(item => item.id))}>
        {allShown ? "Deselect shown" : "Select shown"}
      </button>}
      <button type="button" className={cleared ? "" : "inbox-clear"} disabled={busy || (selecting && !selected.length)}
        onClick={() => apply(!selecting)}>
        <Icon name={cleared ? "refresh" : "trash"} size={16} /> {verb} {selecting ? "selected" : "all"}
      </button>
    </div>
    {items.map(item => <div className="inbox-record" key={item.id} data-selected={selected.includes(item.id)}>
      {selecting && <label className="inbox-check">
        <input type="checkbox" aria-label={"Select message from " + item.sender + ", " + item.preview} checked={selected.includes(item.id)}
          disabled={busy} onChange={event => setIds(event.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))} />
      </label>}
      <FeedbackMessage {...item} />
    </div>)}
  </>;
}
