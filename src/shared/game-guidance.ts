import type { GameId } from "./brain-games";
export const tips: Partial<Record<GameId, string>> = {
  climb: "Scan one ring of stars at a time, from the centre out.",
  lanterns:
    "Start with a line that needs every square lit. Use its intersection with the other lines to narrow your choices.",
  bridge:
    "Compare the first and last words. Change one of the two letters that differ, then check the clue.",
  hunt: "Locate the first letter. Check its eight neighbours for the second letter before tracing a straight line.",
  mosaic:
    "Match an outer corner first. Look at the positions of the two blank sides before checking the symbols.",
  knight:
    "Trace one jump at a time. A square first reached on an earlier jump does not belong to a later step.",
  outlier:
    "Name the category shared by the other words before selecting the exception.",
  mirror:
    "Count how far the starting tile is from the fold. Move that same distance on the opposite side.",
  cipher:
    "Decode the first letter slowly. The same shift applies to the rest of the word.",
  sprint:
    "For the last card, take one away from the total, halve it, then add one.",
  sudoku: "Select a square to see which numbers fit.",
  sequence:
    "Look at the gaps between neighbouring numbers. Compare how those gaps change.",
  route:
    "Tap the starting letter, then tap a neighbouring square for each direction.",
  memory: "Make a short story linking the words in their original order.",
  focus:
    "Tap each matching tile to mark it. Sweep the meadow from left to right for both animals.",
  logic:
    "Scale the equations until a symbol has matching coefficients, then subtract.",
};
export const finishLabels: Partial<Record<GameId, string>> = {
  climb: "Finish climb",
  sudoku: "Finish board",
  lanterns: "Check lanterns",
  bridge: "Check word",
  hunt: "Check trail",
  mosaic: "Check mosaic",
  knight: "Check moves",
  outlier: "Check pick",
  mirror: "Check reflection",
  cipher: "Decode word",
  sprint: "Finish sprint",
  sequence: "Check rhythm",
  route: "Check route",
  memory: "Check recall",
  focus: "Check scan",
  logic: "Check balance",
};
export const recallArt: Record<string, string> = {
  Pine: "🌲",
  Ink: "🖋️",
  Star: "⭐",
  Lake: "🏞️",
  Key: "🔑",
  Ruby: "💎",
  Moss: "🌿",
  Moon: "🌙",
  Pear: "🍐",
  Bell: "🔔",
};

// These examples match the moves in the versioned clips. Update both together.
export const cues: Record<GameId | "challenge", string[]> = {
  frogs: [
    "Tap a frog facing the empty lily pad.",
    "Step one pad or jump over one frog.",
    "Move each colour to the opposite bank.",
  ],
  roost: [
    "Tap a branch to lift its rightmost bird.",
    "Tap a free branch or one ending in the same colour.",
    "Keep going until each colour has its own branch.",
  ],
  ice: [
    "Swipe towards a wall or tap an arrow.",
    "The penguin slides until blocked. Stop on the fish.",
  ],
  parcel: [
    "Walk around the crate to line up a push.",
    "Tap the crate to push it onto the flag.",
  ],
  burrow: [
    "Tap the path just above the mouse.",
    "Go right around the hedge, then up.",
    "Reach the cheese to finish.",
  ],
  fireflies: [
    "Tap a star to flip it and its neighbours.",
    "Light all three rings.",
  ],
  strings: ["Tap two flowers to swap them.", "Uncross every vine."],
  scale: [
    "Weigh 1 against 2. They balance.",
    "Compare 3 and 4. The heavier side drops.",
    "Tap Identify pearl, then tap 3.",
  ],
  recipe: [
    "Slice the bread before you toast it.",
    "Wash the berries, then spread the jam.",
  ],
  towers: [
    "Pick a tower, then tap where its top shell should go.",
    "Use the spare tower to free larger shells.",
    "Rebuild the stack under the flag, smallest on top.",
  ],
  pairs: [
    "Turn two leaves over to reveal animals.",
    "Remember the locations of different animals.",
    "Match all the pairs.",
  ],
  jars: [
    "Fill A and pour all 3 L into B.",
    "Repeat. B takes 1 L, leaving 2 L in A.",
  ],
  shells: [
    "Take one to leave 12.",
    "Take three if the crab takes one.",
    "Leave multiples of four to win.",
  ],
  trio: [
    "Pick three groups of insects.",
    "Match species or make all different. Repeat for count.",
  ],
  slide: [
    "Compare the stamps with the postcard.",
    "Tap a stamp beside the gap to slide it.",
    "Match the picture with the final slot empty.",
  ],
  flood: [
    "Choose a creature touching the flagged reef.",
    "Matching neighbours join you. Collect every creature.",
  ],
  queens: [
    "Each crown needs its own row and column.",
    "Check the diagonals too. Place one crown per row.",
  ],
  pipes: [
    "Tap a pipe to rotate it clockwise.",
    "Follow the blue stream from the drop to the plant.",
  ],
  flipstack: [
    "Tap 4 to flip the top three pancakes.",
    "Place the widest at the bottom and the smallest on top.",
  ],
  domino: [
    "Start with the animal shown above the tiles.",
    "Match the last animal in the chain until all tiles are used.",
  ],
  lanterns: [
    "The second column needs all four lights.",
    "Use the totals to finish each row.",
    "Light the whole bottom row to match its 4.",
  ],
  mosaic: [
    "Pick a piece with two blank outer edges.",
    "Tap the corner where those edges face out.",
    "Match symbols on every inside seam.",
  ],
  knight: [
    "From the knight, go two left and one down. Tap 4.",
    "Count each jump from the knight. Mark all six landings.",
    "Check moves, then tap a destination to see its route.",
  ],
  focus: [
    "Look for owls and foxes in this meadow.",
    "Mark all seven. Tap a tile again to undo.",
  ],
  route: [
    "Start at G. Go right to F and back to G.",
    "Move down twice, then right to L.",
  ],
  hunt: [
    "Find W with an A just below it.",
    "Keep tapping down the column to spell WAVE.",
  ],
  climb: [
    "Tap 1, 2 and 3 in order. A line follows your taps.",
    "Find the next number shown above the stars.",
    "Connect all 16 stars to finish automatically.",
  ],
  sudoku: [
    "The top left box is missing 1. Tap the gap and enter 1.",
    "Use 1 to 4 once per row, column and box.",
    "The final correct digit completes the board.",
  ],
  bridge: [
    "Change one letter in FILE to get FILL.",
    "FILL is one letter away from FALL too.",
  ],
  cipher: [
    "Move K back four letters to G.",
    "Shift each letter back four. Tap G, R, A, P, E.",
  ],
  memory: [
    "Memorise each picture’s position.",
    "Pick Moon for second and Moss for fourth.",
  ],
  sequence: ["The gaps grow by 3 each time.", "Add 16, then 19."],
  outlier: ["Tap Cedar. The other three are herbs."],
  mirror: ["Fold top to bottom. N lands on B."],
  logic: ["One extra sun adds 10.", "The moon is 18 minus 10."],
  sprint: [
    "Six per minute for three minutes gives 18.",
    "Solve each round, then tap Finish sprint.",
  ],
  challenge: [
    "Add 3 to 15. Tap 18.",
    "Answer all three, then tap Finish challenge.",
  ],
};
