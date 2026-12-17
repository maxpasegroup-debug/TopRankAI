"use client";

import { gameBundlePrice, inGameBundle, skillGames } from "@/shared/skill-catalogue";
import { GameTutorialVideo } from "./GameTutorial";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { activityPrices } from "@/shared/activity-prices";
import { brainGames, gameLevels, sudokuSize, type GameLevel, type GameId } from "@/shared/brain-games";
import { startGame } from "@/server/actions/brain-games";
import { startChallenge } from "@/server/actions/studio-brain";
import { Icon } from "../Icon";

const exhibits: Partial<Record<GameId, string[]>> = {
  climb: ["6", "1", "8", "3", "9", "4", "2", "7", "5"],
  sudoku: [..."1·3434·22·4343·1"],
  sequence: ["3", "7", "13", "?"],
  route: ["A", "→", "↓", "·", "·", "↓", "·", "·", "D"],
  memory: ["🔔", "🌲", "🍐", "?"],
  focus: ["🦊","🐸","🐰","🦉","🐸","🐰","🦉","🦊","🐸"],
  logic: ["☀", "☾"],
  knight: [..."··✧·♞·····✧··✧··"],
  outlier: ["Mint", "Sage", "Flute", "Dill"],
  mirror: ["◢", "◣", "◥", "◤"],
  cipher: ["M", "→", "P", "?"],
  sprint: ["×", "÷", "+", "−"],
  lanterns: [..."☀··☀☀·☀☀☀"],
  bridge: ["COLD", "C?RD", "CARD"],
  hunt: [..."WLKOMAIPHFVSTBQE"],
  mosaic: ["◢", "◣", "◥", "◤"],
};
const challenge = { id: "challenge", title: "Daily challenge", category: "Brain Studio",
  instructions: "Answer three short prompts. In a memory round, study the words for eight seconds, then choose the words you remember.",
} as const;
type Game = (typeof brainGames)[number] | typeof challenge;
type PlayState = "new" | "started" | "finished";

function BoardArt({ game }: { game: GameId }) {
  const art = exhibits[game] ?? skillGames.find(g => g.id === game)?.art ?? [];
  return (
    <span className={"arcade-art art-" + game} aria-hidden="true">
      <span className="arcade-pieces">{art.map((tile, i) => <i key={i}>{tile}</i>)}</span>
    </span>
  );
}

function LaunchDialog({ game, day, member, credits, lockedBundle, close }: {
  lockedBundle: boolean;
  game: Game;
  day: string;
  member?: boolean;
  credits: number;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [level, setLevel] = useState<GameLevel>("Easy");
  const [error, action, busy] = useActionState(game.id === "challenge" ? startChallenge : startGame, "");
  const theme = game.id === "challenge" ? "memory" : game.id;
  const included = inGameBundle(game.id);
  const cost = (lockedBundle ? gameBundlePrice : 0) + activityPrices.game;

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const url = new URL(window.location.href);
    if (url.searchParams.get("play") === game.id) {
      url.searchParams.delete("play");
      window.history.replaceState(window.history.state, "", url);
    }
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.documentElement.style.overflow = overflow;
    };
  }, [game.id]);

  function dismiss() {
    if (busy) return;
    ref.current?.close();
    close();
  }

  return (
    <dialog ref={ref} className={"game-launch room-" + theme} aria-labelledby={heading}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => {
        if (busy || event.target !== ref.current) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
      }}>
      <header className="game-launch-cover">
        <button autoFocus type="button" className="game-launch-close" aria-label="Close game instructions" disabled={busy} onClick={dismiss}><Icon name="x" /></button>
      </header>
      <div className="game-launch-body">
        <small>{game.category}</small>
        <h2 id={heading}>{game.title}</h2>
        <h3>How to play</h3>
        <p>{game.instructions}</p>
        <GameTutorialVideo game={game.id} title={game.title} />
        <div className="game-launch-price">
          <Icon name="wallet" size={20} />
          <strong>{lockedBundle ? "20 games · " + gameBundlePrice + " credits + 1 to play" : "1 credit per round"}</strong><span>{credits} available</span>
        </div>
        <p className="game-launch-timing"><Icon name="clock" size={16} />{skillGames.some(g=>g.id===game.id) ? "Take your time. You can undo moves or restart before saving the solved board." : game.id === "sudoku" || game.id === "climb" ? "The timer starts when you play. The grid finishes automatically." : "The timer starts when you play. Your first result counts for today."}</p>
        {included && <p>The collection unlock lasts across Pro renewals. Each play or retry costs 1 credit while Pro is active.</p>}
        <form action={action}>
          <input type="hidden" name="roundPrice" value={activityPrices.game} />
          {lockedBundle && <input type="hidden" name="bundlePrice" value={gameBundlePrice} />}
          <fieldset className="game-levels" disabled={busy}>
            <legend>Difficulty</legend>
            <div>{gameLevels.map(option => <label key={option}>
              <input type="radio" name="difficulty" value={option} checked={level === option} onChange={() => setLevel(option)} />
              <span>{option}{game.id === "sudoku" && <small>{sudokuSize(option)} × {sudokuSize(option)}</small>}</span>
            </label>)}</div>
          </fieldset>
          <input type="hidden" name="game" value={game.id} />
          <input type="hidden" name="day" value={day} />
          {error && <p role="alert">{error}</p>}
          {credits < cost ? (
            <>
              <p role="alert">{credits===0?"You’re out of credits.":"You need "+(cost-credits)+" more credits."} {member?"Top up to continue.":"Choose a plan to keep playing."}</p>
              <Link href={member?"/app/subscriptions#top-up":"/app/subscriptions"} className="arcade-primary">{member?"Top up credits":"View plans"}</Link>
            </>
          ) : (
            <button className="arcade-primary" disabled={busy}>
              <Icon name="play" size={17} />{busy ? "Opening…" : lockedBundle ? "Unlock and play · " + cost + " credits" : "Spend 1 credit and play"}
            </button>
          )}
        </form>
      </div>
    </dialog>
  );
}

export function ArcadeCard({ game = challenge, state, day, member = false, credits, initiallyOpen = false, lockedBundle = false }: {
  lockedBundle?: boolean;
  game?: Game;
  state: PlayState;
  day: string;
  member?: boolean;
  credits: number;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  const extra = game.id === "challenge";
  const stateLabel = state === "finished" ? "View result" : state === "started" ? "Resume" : lockedBundle ? "Preview" : "Play";
  const title = extra ? "today’s extra challenge" : game.title;
  const label = (state === "finished" ? "View result for" : stateLabel) + " " + title;
  const theme = game.id === "challenge" ? "memory" : game.id;
  const classes = extra ? "arcade-challenge arcade-primary room-memory" : "arcade-card room-" + theme;
  const contents = game.id === "challenge" ? (
    <><Icon name={state === "finished" ? "check" : "play"} size={16} />{label}</>
  ) : (
    <>
      <BoardArt game={game.id} />
      <span className="arcade-caption">
        <small>{game.category}</small><strong>{game.title}</strong>
        <span className="arcade-detail">{game.detail}</span>
      </span>
      <span className="arcade-open" data-completed={state === "finished"}>
        <Icon name={state === "finished" ? "check" : "play"} size={15} />{stateLabel}
      </span>
    </>
  );
  if (state !== "new") {
    return <Link href={extra ? "/app/brain?view=challenge" : "/app/brain/games/" + game.id} className={classes} aria-label={label}>{contents}</Link>;
  }
  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button type="button" ref={trigger} className={classes} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>{contents}</button>
      {open && <LaunchDialog member={member} game={game} day={day} credits={credits} lockedBundle={lockedBundle} close={close} />}
    </>
  );
}
