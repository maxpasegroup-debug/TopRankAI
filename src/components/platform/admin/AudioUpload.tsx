"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function AudioUpload() {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return (
    <form
      className="ops-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget,
          data = new FormData(form);
        setBusy(true);
        setMessage("");
        try {
          const r = await fetch("/api/admin/brain/audio", {
            method: "POST",
            body: data,
          });
          const result = await r.json();
          if (!r.ok) throw Error(result.message);
          form.reset();
          setMessage("Recording saved.");
          router.refresh();
        } catch (err) {
          setMessage(err instanceof Error ? err.message : "Upload failed.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Recording title
        <input name="title" required maxLength={140} />
      </label>
      <div className="ops-pair">
        <label>
          Topic
          <input name="topic" required placeholder="Study focus" />
        </label>
        <label>
          Language
          <input name="language" defaultValue="English" required />
        </label>
      </div>
      <label>
        Audio file · MP3, WAV or OGG
        <input type="file" name="file" required accept=".mp3,.wav,.ogg" />
      </label>
      <label className="ops-inline">
        <input type="checkbox" name="published" />
        Publish to students now
      </label>
      <button className="tp-btn" disabled={busy}>
        {busy ? "Uploading…" : "Upload recording"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
