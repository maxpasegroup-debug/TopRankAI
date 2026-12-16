"use client";

import { useId, useRef, useState } from "react";
import type { GameId } from "@/shared/brain-games";

type Props = { game: GameId | "challenge"; title: string };

export function GameTutorialVideo({ game, title }: Props) {
  return <video className="game-tutorial-film" autoPlay muted loop playsInline disablePictureInPicture disableRemotePlayback preload="auto"
    aria-label={title + " worked example"} poster={"/game-demos/" + game + ".webp?v=3"}
    src={"/game-demos/" + game + ".mp4?v=3"} />;
}

export function GameTutorialButton({ game, title, instructions }: Props & { instructions: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);
  const heading = useId();
  return <>
    <button type="button" className="arcade-focus" aria-haspopup="dialog"
      onClick={() => { setPlaying(true); dialog.current?.showModal(); }}>How to play</button>
    <dialog ref={dialog} className="game-launch game-help" aria-labelledby={heading} onClose={() => setPlaying(false)}>
      <div className="game-launch-body">
        <header><h2 id={heading}>{title}</h2>
          <button type="button" className="arcade-focus" onClick={() => dialog.current?.close()}>Close</button></header>
        <p>{instructions}</p>
        {playing && <GameTutorialVideo game={game} title={title} />}
      </div>
    </dialog>
  </>;
}
