"use client";
import { AudioPlayer } from "@/components/platform/AudioPlayer";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
function MediaDrop({ cover, version }: { cover?: boolean; version: number }) {
  const [file, setFile] = useState<File | null>(null),
    [src, setSrc] = useState("");
  useEffect(() => {
    setFile(null);
  }, [version]);
  useEffect(() => {
    if (!file) {
      setSrc("");
      return;
    }
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="ops-media" data-selected={Boolean(file)}>
      {src && (cover ? <img alt="Selected recording cover" src={src} /> : <AudioPlayer key={src} label="Recording preview" preload="metadata" src={src} />)}
      <label className={file ? "ops-change" : "ops-drop"}>
        {file ? <strong>Change {cover ? "cover" : "audio"}</strong> : <>
        <strong>{cover ? "Cover image" : "Audio recording"}</strong>
        <small>Drop a file here or choose a file</small>
        <span>
          {cover
            ? "JPEG, PNG or WebP · up to 2 MB"
            : "MP3, WAV or OGG · up to 23 MB"}
        </span></>}
        <input
          type="file"
          name={cover ? "thumbnail" : "file"}
          required
          aria-label={cover ? "Choose cover image" : "Choose recording"}
          accept={cover ? ".jpg,.jpeg,.png,.webp" : ".mp3,.wav,.ogg"}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>

    </div>
  );
}
export function AudioUpload() {
  const router = useRouter(),
    [version, setVersion] = useState(0),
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
          setVersion((v) => v + 1);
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
      <div className="ops-pair">
        <MediaDrop cover version={version} />
        <MediaDrop version={version} />
      </div>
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
