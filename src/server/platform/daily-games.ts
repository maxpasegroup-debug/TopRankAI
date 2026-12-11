import { createHash } from "node:crypto";
import { type GameAnswer, type GameId, type Puzzle } from "@/shared/brain-games";
export function dailyGame(
  day: string,
  game: GameId,
): { puzzle: Puzzle; answers: string[] } {
  let seed = createHash("sha256")
    .update(day + "/" + game)
    .digest()
    .readUInt32LE();
  function roll(max: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * max);
  }
  function shuffle<T>(values: T[]) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = roll(i + 1);
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }
  let prompt = "",
    cells: string[] = [],
    labels: string[] = [],
    answers: string[] = [],
    columns = 4;
  const details: Partial<Puzzle> = {};
  if (game === "lanterns") {
    const rows = shuffle([1, 2, 3, 4]),
      order = shuffle([0, 1, 2, 3]);
    cells = Array.from("ABCDEFGHIJKLMNOP");
    const lamps = cells.map((_, i) => order[i % 4] < rows[Math.floor(i / 4)]);
    details.rowTotals = rows;
    details.columnTotals = order.map(
      (column) => rows.filter((length) => column < length).length,
    );
    answers = [cells.filter((_, i) => lamps[i]).join("")];
    labels = ["Lit squares"];
    prompt =
      "Tap squares to light them. Match the lamp totals beside every row and above every column. Tap a lit square again to turn it off.";
  } else if (game === "bridge") {
    const chains = [
      ["COLD", "CORD", "CARD", "A thick string"],
      ["FALL", "FILL", "FILE", "Make a container full"],
      ["BAKE", "BIKE", "BITE", "A two-wheeled pedal vehicle"],
      ["TAPE", "TALE", "TILE", "A story"],
      ["PARK", "DARK", "DART", "The opposite of bright"],
      ["HARE", "CARE", "CORE", "Look after"],
      ["BONE", "CONE", "CANE", "An ice cream holder"],
      ["HEAT", "HEAD", "BEAD", "Where a hat sits"],
      ["FISH", "FIST", "MIST", "A closed hand"],
      ["GLOW", "GROW", "GREW", "Increase in size"],
    ];
    const [left, middle, right, clue] = chains[roll(chains.length)];
    cells = roll(2) ? [left, "?", right] : [right, "?", left];
    columns = 3;
    labels = ["Bridge word"];
    answers = [middle];
    prompt =
      "Fill the middle rung. Each step changes exactly one letter in place. Your clue is “" +
      clue +
      "”.";
  } else if (game === "hunt") {
    const words = [
      "PEAR",
      "DOVE",
      "SILK",
      "LAMP",
      "FROG",
      "PINE",
      "DRUM",
      "WAVE",
      "LIME",
      "BARK",
      "MOTH",
      "FORK",
    ];
    const word = words[roll(words.length)];
    const step = shuffle([1, 4, 5, -3])[0];
    const first =
      step === 1 ? roll(4) * 4 : step === 4 ? roll(4) : step === 5 ? 0 : 12;
    const path = Array.from({ length: 4 }, (_, i) => first + i * step);
    if (roll(2)) path.reverse();
    const filler = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").filter(
      (letter) => !word.includes(letter),
    );
    cells = Array.from({ length: 16 }, () => filler[roll(filler.length)]);
    path.forEach((index, i) => {
      cells[index] = word[i];
    });
    labels = ["Traced squares"];
    answers = [path.join("-")];
    prompt =
      "Find " +
      word +
      " in one straight line, horizontally, vertically or diagonally. Tap its four letters in order.";
  } else if (game === "mosaic") {
    const [x, y, z, w] = shuffle(["●", "★", "◆", "▲", "✚", "☾"]).slice(0, 4);
    const names = shuffle([
      "Fern",
      "Dune",
      "Mist",
      "Reed",
      "Fernwood",
      "Ember",
    ]).slice(0, 4);
    details.pieces = shuffle([
      { name: names[0], right: x, bottom: y },
      { name: names[1], left: x, bottom: z },
      { name: names[2], top: y, right: w },
      { name: names[3], top: z, left: w },
    ]);
    cells = ["", "", "", ""];
    columns = 2;
    labels = ["Tile order"];
    answers = [names.join("-")];
    prompt =
      "Rebuild the square. Place a piece by tapping it, then a board slot. Inner symbols must touch their match and blank edges face outwards.";
  } else if (game === "sudoku") {
    const digits = shuffle(["1", "2", "3", "4"]),
      hidden = [1, 3, 4, 7, 8, 10, 13];
    cells = Array.from(
      { length: 16 },
      (_, i) =>
        digits[(2 * Math.floor(i / 4) + Math.floor(i / 8) + (i % 4)) % 4],
    );
    for (const i of hidden) {
      answers.push(cells[i]);
      labels.push(
        "Row " + (Math.floor(i / 4) + 1) + ", column " + ((i % 4) + 1),
      );
      cells[i] = "";
    }
    prompt = "Use 1 to 4 once in each row, column and outlined two-by-two box.";
  } else if (game === "sequence") {
    const a = roll(17) + 2,
      b = roll(7) + 2,
      c = roll(4) + 1;
    let n = a;
    columns = 3;
    cells = Array.from({ length: 6 }, (_, i) => {
      const v = n;
      n += b + i * c;
      return String(v);
    });
    answers = cells.slice(-2);
    cells.splice(-2, 2, "?", "?");
    labels = ["Fifth number", "Sixth number"];
    prompt =
      "The gaps grow by the same amount each time. Complete the sequence.";
  } else if (game === "route") {
    cells = shuffle("ABCDEFGHIJKLMNOP".split(""));
    let pos = roll(16);
    const start = pos,
      moves = [];
    const trail = [start];
    for (let i = 0; i < 5; i++) {
      const choices = [
        [pos % 4 < 3, 1, "right"],
        [pos % 4 > 0, -1, "left"],
        [pos >= 4, -4, "up"],
        [pos < 12, 4, "down"],
      ].filter((v) => v[0]);
      const move = choices[roll(choices.length)];
      pos += Number(move[1]);
      moves.push(move[2]);
      trail.push(pos);
    }
    prompt =
      "Start at " +
      cells[start] +
      ". Move " +
      moves.join(", ") +
      ", one square at a time.";
    labels = ["Traced squares"];
    answers = [trail.join("-")];
  } else if (game === "memory") {
    cells = shuffle([
      "Pine",
      "Ink",
      "Star",
      "Lake",
      "Key",
      "Ruby",
      "Moss",
      "Moon",
      "Pear",
      "Bell",
    ]).slice(0, 5);
    columns = 5;
    labels = ["Second tile", "Fourth tile"];
    answers = [cells[1], cells[3]];
    prompt = "Read the five tiles, then cover them and recall two positions.";
  } else if (game === "focus") {
    const marks = shuffle(["◈", "◇", "◆", "○"]);
    columns = 5;
    cells = shuffle([
      ...Array(roll(5) + 3).fill(marks[0]),
      ...Array(roll(6) + 3).fill(marks[1]),
      ...Array(8).fill(marks[2]),
      ...Array(4).fill(marks[3]),
    ]);
    labels = ["Marked squares"];
    answers = [cells.flatMap((symbol, i) => marks.slice(0, 2).includes(symbol) ? [i] : []).join("-")];
    prompt = "Mark every " + marks[0] + " and " + marks[1] + ". Tap a marked tile again to clear it.";
  } else if (game === "knight") {
    columns = 5;
    const start = roll(25);
    cells = Array.from({ length: 25 }, (_, i) =>
      i === start ? "♞" : String.fromCharCode(65 + i),
    );
    const reachable = cells.flatMap((_, i) =>
      Math.abs(Math.floor(i / 5) - Math.floor(start / 5)) *
        Math.abs((i % 5) - (start % 5)) ===
      2
        ? [i]
        : [],
    );
    answers = [
      reachable
        .map((i) => cells[i])
        .sort()
        .join(""),
    ];
    labels = ["Reachable squares"];
    prompt =
      "Tap every square the knight could reach in one move. Move two rows and one column, or two columns and one row.";
  } else if (game === "outlier") {
    const groups = [
      ["Tulip", "Daisy", "Iris", "Lily"],
      ["Silver", "Gold", "Copper", "Iron"],
      ["Flute", "Organ", "Banjo", "Cello"],
      ["Mint", "Sage", "Dill", "Basil"],
      ["Cedar", "Pine", "Birch", "Maple"],
    ];
    const [base, odd] = shuffle(groups);
    const outsider = shuffle([...odd])[0];
    cells = shuffle([...shuffle([...base]).slice(0, 3), outsider]);
    columns = 2;
    answers = [outsider];
    labels = ["Odd word"];
    prompt =
      "Three cards belong to one family. Tap the word from a different family.";
  } else if (game === "mirror") {
    columns = 4;
    cells = shuffle("ABCDEFGHIJKLMNOP".split(""));
    const start = roll(16),
      horizontal = roll(2);
    const end = horizontal
      ? (3 - Math.floor(start / 4)) * 4 + (start % 4)
      : Math.floor(start / 4) * 4 + 3 - (start % 4);
    labels = ["Reflected tile"];
    answers = [cells[end]];
    prompt =
      "Start at " +
      cells[start] +
      ". Fold the board across its " +
      (horizontal ? "horizontal" : "vertical") +
      " centre line. Tap the tile that meets your start.";
  } else if (game === "cipher") {
    const word = shuffle([
        "ORBIT",
        "RIVER",
        "MANGO",
        "PLANT",
        "EMBER",
        "OCEAN",
        "TIGER",
        "PIANO",
        "METAL",
        "GRAPE",
      ])[0],
      shift = roll(8) + 1;
    cells = [...word].map((c) =>
      String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + shift) % 26)),
    );
    columns = 5;
    prompt =
      "Each letter was moved forward " +
      shift +
      " places in the alphabet. Move them back, wrapping A to Z, to recover the word.";
    labels = ["Decoded word"];
    answers = [word];
  } else if (game === "sprint") {
    const step = roll(7) + 3,
      factor = roll(5) + 2,
      x = roll(8) + 4;
    columns = 1;
    cells = [
      "A machine makes " +
        step +
        " parts per minute. How many in " +
        factor +
        " minutes?",
      "After a quarter of " + x * 4 + " cards are removed, how many remain?",
      "Two consecutive integers add up to " +
        (2 * x + 1) +
        ". What is the larger?",
    ];
    labels = ["1 · Parts", "2 · Cards", "3 · Larger integer"];
    answers = [String(step * factor), String(3 * x), String(x + 1)];
    prompt =
      "Read each problem and tap its answer tile.";
  } else {
    const sun = roll(10) + 2,
      moon = roll(9) + 1;
    columns = 1;
    cells = [
      "2 suns + 1 moon = " + (2 * sun + moon),
      "1 sun + 1 moon = " + (sun + moon),
    ];
    labels = ["Value of one sun", "Value of one moon"];
    answers = [String(sun), String(moon)];
    prompt = "Each symbol keeps the same value in both equations.";
  }
  if (["sequence", "logic", "sprint"].includes(game)) {
    details.choices = answers.map(value => {
      const n = Number(value);
      const offsets = shuffle([-5,-4,-3,-2,-1,1,2,3,4,5].filter(offset => n + offset >= 0));
      return shuffle([value, ...offsets.slice(0,3).map(offset => String(n + offset))]);
    });
  } else if (game === "memory") {
    details.choices = labels.map(() => shuffle([...cells]));
  } else if (game === "cipher" || game === "bridge") {
    const letters = [...answers[0]];
    const extra = shuffle([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].filter(letter => !letters.includes(letter)));
    details.rack = shuffle([...letters, ...extra.slice(0, 3)]);
  }
  return {
    puzzle: {
      ...details,
      cells,
      labels,
      columns,
      prompt,
      recall: game === "memory",
    },
    answers,
  };
}

// Convert the board's internal tile IDs into the moves a learner actually saw.
function boardAnswer(game: GameId, puzzle: Puzzle, value: string) {
  const square = (index: number) => "R" + (Math.floor(index / puzzle.columns) + 1) + "C" + (index % puzzle.columns + 1);
  if (game === "focus") return value.split("-").map(Number).map(square).join(", ");
  if (game === "route" || game === "hunt") {
    return value.split("-").map(Number).map(i => puzzle.cells[i] + " (" + square(i) + ")").join(" → ");
  }
  if (game === "lanterns") return Array.from(value, c => square(puzzle.cells.indexOf(c))).join(", ");
  if (game === "knight") return value.split("").join(", ");
  if (game === "mosaic") return value.split("-").join(" · ");
  return value;
}

export function reviewDailyGame(day: string, game: GameId, form: FormData): GameAnswer[] | null {
  const { puzzle, answers } = dailyGame(day, game);
  const review: GameAnswer[] = [];
  for (const [i, expected] of answers.entries()) {
    const field = form.get("answer" + i);
    if (typeof field !== "string" || !field.trim() || field.length > 512) return null;
    const chosen = field.trim();
    if (puzzle.choices && !puzzle.choices[i].includes(chosen)) return null;
    if (puzzle.rack && chosen.length !== expected.length) return null;
    if (game === "route" || game === "hunt" || game === "focus") {
      const indices = chosen.split("-");
      if (indices.some(v => !/^\d+$/.test(v) || Number(v) >= puzzle.cells.length)) return null;
      if (game !== "focus" && indices.length !== expected.split("-").length) return null;
    }
    const correct = chosen === expected;
    if (game === "sudoku" && !correct) return null;
    review.push({
      label: game === "sprint" ? puzzle.cells[i] : puzzle.labels[i],
      chosen: boardAnswer(game, puzzle, chosen),
      expected: boardAnswer(game, puzzle, expected),
      correct,
    });
  }
  return review;
}
