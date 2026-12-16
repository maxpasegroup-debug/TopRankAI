"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clearNotifications, removeExamNotes } from "@/server/actions/list-removal";
import { confirmAction, toast } from "../AppToaster";
import { Icon } from "../Icon";
import "./manage-items.css";

type Item = { id: string; label: string; content: ReactNode };
type Props = { items: Item[]; scope: { kind: "notifications"; readAction: ReactNode } | { kind: "notes"; examId: string; examName: string } };

export function ManageItems({ items, scope }: Props) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [busy, start] = useTransition();
  const notes = scope.kind === "notes";
  const noun = notes ? "notes" : "notifications";
  const verb = notes ? "Delete" : "Clear";
  const selected = items.filter(item => ids.includes(item.id)).map(item => item.id);
  const allVisible = selected.length === items.length;
  const button = "tp-btn tp-btn-ghost tp-btn-sm";

  async function remove(all: boolean) {
    if (!all && !selected.length) return;
    const target = all ? "all " + noun + (notes ? " for " + scope.examName : "") :
      selected.length + " selected " + (selected.length === 1 ? (notes ? "note" : "notification") : noun);
    if (!await confirmAction({
      title: verb + " " + target + "?",
      description: notes ? "These saved notes will be permanently deleted." : "These messages will be removed from your inbox.",
      confirmLabel: verb + (all ? " all" : " selected"), tone: "danger",
    })) return;
    start(async () => {
      try {
        const choice = all ? { mode: "all" as const } : { mode: "selected" as const, ids: selected };
        const count = notes ? await removeExamNotes(scope.examId, choice) : await clearNotifications(choice);
        setIds([]); setSelecting(false);
        if (!notes) window.dispatchEvent(new Event("toprank-inbox"));
        toast.success(count ? count + " " + (count === 1 ? (notes ? "note" : "notification") : noun) + (notes ? " deleted." : " cleared.") : "Already up to date.");
        router.refresh();
      } catch { toast.error("Couldn’t update this list. Please try again."); }
    });
  }
  return <div className="managed-library" data-library={scope.kind}>
    <div className="managed-controls" role="group" aria-label={"Manage " + noun}>
      {!notes && !selecting && scope.readAction}
      <button type="button" className={button} disabled={busy} aria-pressed={selecting} onClick={() => { setSelecting(!selecting); setIds([]); }}>
        {notes ? (selecting ? "Cancel selection" : "Select notes") : (
          <><Icon name={selecting ? "x" : "check-square"} size={16} /> {selecting ? "Cancel" : "Select"}</>
        )}
      </button>
      {selecting && <>
        <button type="button" className={button} disabled={busy} onClick={() => setIds(allVisible ? [] : items.map(item => item.id))}>{allVisible ? "Deselect shown" : "Select shown"}</button>
        <button type="button" className={button + " managed-clear"} disabled={busy || !selected.length} onClick={() => remove(false)}>
          {notes ? "Delete selected" : <><Icon name="trash" size={16} /> Clear</>} ({selected.length})
        </button>
      </>}
      {(notes || !selecting) && (
        <button type="button" className={button + " managed-clear"} disabled={busy} onClick={() => remove(true)}>
          {notes ? "Delete all notes" : <><Icon name="trash" size={16} /> Clear all</>}
        </button>
      )}
    </div>
    <div className={notes ? "tp-grid tp-grid-2" : "managed-notices"}>
      {items.map(item => <div key={item.id} className="managed-item" data-selecting={selecting}>
        {selecting && <input type="checkbox" aria-label={"Select " + item.label} disabled={busy} checked={selected.includes(item.id)}
          onChange={event => setIds(event.target.checked ? [...selected, item.id] : selected.filter(id => id !== item.id))} />}
        {item.content}
      </div>)}
    </div>
  </div>;
}
