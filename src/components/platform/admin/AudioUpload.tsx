"use client";
import {audioCategories} from "@/shared/audio-categories";
import {quests} from "@/shared/audio-quests";
import {QuestCover} from "../app/QuestCover";
import { AudioPlayer } from "@/components/platform/AudioPlayer";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
function MediaDrop({ cover, version }: { cover?: React.ReactNode; version: number }) {
  const [file, setFile] = useState<File | null>(null),
    [src, setSrc] = useState(""),
    [seconds, setSeconds] = useState(0);
  useEffect(() => {
    setFile(null);
    setSeconds(0);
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
      {cover && !src && <div style={{width:"100%",aspectRatio:"16/9",display:"grid",overflow:"hidden",borderRadius:12}}>{cover}</div>}
      {!cover && <input type="hidden" name="seconds" value={seconds}/>}
      {src && (cover ? <img alt="Selected recording cover" src={src} /> : <AudioPlayer key={src} label="Recording preview" preload="metadata" onLoadedMetadata={e=>{const n=e.currentTarget.duration;setSeconds(Number.isFinite(n)?Math.round(n):0)}} src={src} />)}
      <label className={file ? "ops-change" : "ops-drop"}>
        {file ? <strong>Change {cover ? "cover" : "audio"}</strong> : <>
        <strong>{cover ? "Custom cover (optional)" : "Audio recording"}</strong>
        <small>{cover?"Leave empty to use the quest artwork":"Drop a file here or choose a file"}</small>
        <span>
          {cover
            ? "JPEG, PNG or WebP · up to 2 MB"
            : "MP3, WAV or OGG · up to 23 MB"}
        </span></>}
        <input
          type="file"
          name={cover ? "thumbnail" : "file"}
          required={!cover}
          aria-label={cover ? "Choose cover image" : "Choose recording"}
          accept={cover ? ".jpg,.jpeg,.png,.webp" : ".mp3,.wav,.ogg"}
          onChange={(e) => {setSeconds(0);setFile(e.target.files?.[0] ?? null)}}
        />
      </label>

    </div>
  );
}
export function AudioUpload() {
  const [category,setCategory]=useState(0);
  const [episode,setEpisode]=useState(1);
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
          setCategory(0);
          setEpisode(1);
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
        Category
        <select className="tp-input" name="topic" value={audioCategories[category][1]} onChange={e=>{setCategory(e.target.selectedIndex);setEpisode(1)}}>{audioCategories.map(c=><option key={c[0]}>{c[1]}</option>)}</select>
      </label>
      <label>
          Audio quest
          <select key={category} className="tp-input" name="title" onChange={e=>setEpisode(e.target.selectedIndex+1)} required>{quests[audioCategories[category][0]].map((q,i)=><option key={q} value={q}>{i+1}. {q}</option>)}</select>
      </label>
      <div className="quest-media-fields">
        <MediaDrop cover={<QuestCover category={audioCategories[category]} episode={episode}/>} version={version} />
        <div>
          <strong>{quests[audioCategories[category][0]][episode-1]}</strong>
          <label>
            Language
            <input name="language" defaultValue="English" required />
          </label>
          <MediaDrop version={version} />
        </div>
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
