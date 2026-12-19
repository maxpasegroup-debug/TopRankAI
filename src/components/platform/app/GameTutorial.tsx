"use client";

import { useId, useRef, useState } from "react";
import type { GameId } from "@/shared/brain-games";
import { inGameBundle } from "@/shared/skill-catalogue";

type Props = { game: GameId | "challenge"; title: string };

import { cues } from "@/shared/game-guidance";
export function GameTutorialVideo({ game, title }: Props) {
  const base = (inGameBundle(game) ? "/api/brain/demos/" : "/game-demos/") + game;
  const steps = cues[game];
  const [index, setIndex] = useState(0);
  return <figure className="demo-walkthrough">
    <video className="game-tutorial-film"
      onTimeUpdate={event=>{
        const clip=event.currentTarget;
        if (clip.duration>0) setIndex(Math.min(steps.length-1,Math.floor(clip.currentTime/clip.duration*steps.length)));
      }} autoPlay muted loop playsInline disablePictureInPicture disableRemotePlayback preload="auto"
      aria-label={title + " worked example"} poster={base + ".webp?v=7"}
      src={base + ".mp4?v=7"} />
    <figcaption>
      {steps.length > 1 && <b>{index + 1} / {steps.length}</b>}
      <span>{steps.map((step, i) => <span key={step} aria-hidden={i !== index}>{step}</span>)}</span>
    </figcaption>
  </figure>;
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
