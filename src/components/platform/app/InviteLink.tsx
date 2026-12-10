"use client";
import { useState } from "react";
export function InviteLink({ url }: { url: string }) {
  const [copied, set] = useState("");
  return (
    <div className="studio-form">
      <label>
        Your invite link
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <div className="studio-links">
        <button
          type="button"
          className="tp-btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              set("Invite link copied.");
            } catch {
              set("Select and copy the link above.");
            }
          }}
        >
          Copy link
        </button>
        <a
          target="_blank"
          rel="noreferrer"
          href={
            "https://wa.me/?text=" +
            encodeURIComponent("Join me on TopRank AI " + url)
          }
        >
          Share on WhatsApp ↗
        </a>
      </div>
      <p role="status">{copied}</p>
    </div>
  );
}
