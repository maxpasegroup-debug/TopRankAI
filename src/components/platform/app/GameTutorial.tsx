"use client";

import { useId, useRef, useState } from "react";
import type { GameId } from "@/shared/brain-games";
import { inGameBundle } from "@/shared/skill-catalogue";

type Props = { game: GameId | "challenge"; title: string };

// These examples match the moves in the versioned clips. Update both together.
const cues: Record<Props["game"], string[]> = {
  frogs:["Tap a frog facing the empty lily pad.","Step one pad or jump over one frog.","Move each colour to the opposite bank."],
  roost:["Tap a branch to lift its rightmost bird.","Tap a free branch or one ending in the same colour.","Keep going until each colour has its own branch."],
  ice:["Swipe towards a wall or tap an arrow.","The penguin slides until blocked. Stop on the fish."],
  parcel:["Walk around the crate to line up a push.","Tap the crate to push it onto the flag."],
  burrow:["Tap the path just above the mouse.","Go right around the hedge, then up.","Reach the cheese to finish."],
  fireflies:["Tap a star to flip it and its neighbours.","Light all three rings."],
  strings:["Tap two flowers to swap them.","Uncross every vine."],
  scale:["Weigh 1 against 2. They balance.","Compare 3 and 4. The heavier side drops.","Tap Identify pearl, then tap 3."],
  recipe:["Slice the bread before you toast it.","Wash the berries, then spread the jam."],
  towers:["Pick a tower, then tap where its top shell should go.","Use the spare tower to free larger shells.","Rebuild the stack under the flag, smallest on top."],
  pairs:["Turn two leaves over to reveal animals.","Remember the locations of different animals.","Match all the pairs."],
  jars:["Fill A and pour all 3 L into B.","Repeat. B takes 1 L, leaving 2 L in A."],
  shells:["Take one to leave 12.","Take three if the crab takes one.","Leave multiples of four to win."],
  trio:["Pick three groups of insects.","Match species or make all different. Repeat for count."],
  slide:["Compare the stamps with the postcard.","Tap a stamp beside the gap to slide it.","Match the picture with the final slot empty."],
  flood:["Choose a creature touching the flagged reef.","Matching neighbours join you. Collect every creature."],
  queens:["Each crown needs its own row and column.","Check the diagonals too. Place one crown per row."],
  pipes:["Tap a pipe to rotate it clockwise.","Follow the blue stream from the drop to the plant."],
  flipstack:["Tap 4 to flip the top three pancakes.","Place the widest at the bottom and the smallest on top."],
  domino:["Start with the animal shown above the tiles.","Match the last animal in the chain until all tiles are used."],
  lanterns:["The second column needs all four lights.","Use the totals to finish each row.","Light the whole bottom row to match its 4."],
  mosaic:["Pick a piece with two blank outer edges.","Tap the corner where those edges face out.","Match symbols on every inside seam."],
  knight:["From the knight, go two left and one down. Tap 4.","Count each jump from the knight. Mark all six landings.","Check moves, then tap a destination to see its route."],
  focus:["Look for owls and foxes in this meadow.","Mark all seven. Tap a tile again to undo."],
  route:["Start at G. Go right to F and back to G.","Move down twice, then right to L."],
  hunt:["Find W with an A just below it.","Keep tapping down the column to spell WAVE."],
  climb:["Tap 1, 2 and 3 in order. A line follows your taps.","Find the next number shown above the stars.","Connect all 16 stars to finish automatically."],
  sudoku:["The top left box is missing 1. Tap the gap and enter 1.","Use 1 to 4 once per row, column and box.","The final correct digit completes the board."],
  bridge:["Change one letter in FILE to get FILL.","FILL is one letter away from FALL too."],
  cipher:["Move K back four letters to G.","Shift each letter back four. Tap G, R, A, P, E."],
  memory:["Memorise each picture’s position.","Pick Moon for second and Moss for fourth."],
  sequence:["The gaps grow by 3 each time.","Add 16, then 19."],
  outlier:["Tap Cedar. The other three are herbs."],
  mirror:["Fold top to bottom. N lands on B."],
  logic:["One extra sun adds 10.","The moon is 18 minus 10."],
  sprint:["Six per minute for three minutes gives 18.","Solve each round, then tap Finish sprint."],
  challenge:["Add 3 to 15. Tap 18.","Answer all three, then tap Finish challenge."],
};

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
