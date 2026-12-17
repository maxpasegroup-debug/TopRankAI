import { createHash } from "node:crypto";
import { isSkillGame } from "@/shared/skill-catalogue";
import { initialTurn } from "@/shared/skill-boards/types";
import { playTurn } from "@/shared/skill-boards/rules";
import { skillGame } from "./skill-games";
import { knightPaths } from "@/shared/knight-paths";
import { largerSudoku } from "./sudoku";
import { knightLabel, offsetDay, sudokuBoxWidth, sudokuSize, gameLevels, type GameLevel, type GameAnswer, type GameId, type Puzzle } from "@/shared/brain-games";
function generateGame(
  day: string,
  game: GameId,
  difficulty: GameLevel,
  variant = 0,
): { puzzle: Puzzle; answers: string[] } {
  const tier = gameLevels.indexOf(difficulty);
  let seed = createHash("sha256")
    .update(day + "/" + game + (tier ? "/" + difficulty : "") + (variant ? "/variant/" + variant : ""))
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
  if (isSkillGame(game)) return skillGame(game, tier, roll);
  let prompt = "",
    cells: string[] = [],
    labels: string[] = [],
    answers: string[] = [],
    columns = 4;
  const details: Partial<Puzzle> = {};
  if (game === "climb") {
    columns = 4 + 2 * tier;
    cells = shuffle(Array.from({length: columns * columns}, (_, i) => String(i + 1)));
    answers = [Array.from({length: cells.length}, (_, i) => cells.indexOf(String(i + 1))).join("-")];
    labels = ["Climb order"];
    prompt = "Connect the stars from 1 to " + cells.length + " in order. Tap each number to trace your constellation.";
  } else if (game === "lanterns") {
    columns = 4 + 2 * tier;
    const indices = Array.from({ length: columns }, (_, i) => i);
    const rows = shuffle(indices.map(i => i + 1)), order = shuffle([...indices]);
    cells = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#"].slice(0, columns * columns);
    const lamps = cells.map((_, i) => order[i % columns] < rows[Math.floor(i / columns)]);
    details.rowTotals = rows;
    details.columnTotals = order.map(
      (column) => rows.filter((length) => column < length).length,
    );
    answers = [cells.filter((_, i) => lamps[i]).join("")];
    labels = ["Lit squares"];
    prompt =
      "Tap squares to light them. Match the lamp totals beside every row and above every column. Tap a lit square again to turn it off.";
  } else if (game === "bridge") {
    const chains = tier === 2 ? [
      ["SINGER", "FINGER", "FINDER", "A digit on a hand"],
      ["BITTER", "BETTER", "LETTER", "Improved in quality"],
      ["WANDER", "WONDER", "PONDER", "A feeling of amazement"],
    ] : tier === 1 ? [
      ["SLATE", "PLATE", "PLACE", "A dish used to serve food"],
      ["HEART", "HEARD", "BEARD", "Perceived a sound"],
      ["BRICK", "TRICK", "TRACK", "A clever deception"],
    ] : [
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
    const words = tier === 2 ? ["MOUNTAIN", "SUNLIGHT", "RAINDROP", "ELEPHANT"] : tier === 1 ? ["STREAM", "GARDEN", "BRONZE", "PLANET"] : [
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
    columns = word.length;
    const step = shuffle([1, columns, columns + 1, 1 - columns])[0];
    const first = step === 1 ? roll(columns) * columns : step === columns ? roll(columns) : step > 0 ? 0 : columns * (columns - 1);
    const path = Array.from({ length: columns }, (_, i) => first + i * step);
    if (roll(2)) path.reverse();
    const filler = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").filter(
      (letter) => !word.includes(letter),
    );
    cells = Array.from({ length: columns * columns }, () => filler[roll(filler.length)]);
    path.forEach((index, i) => {
      cells[index] = word[i];
    });
    labels = ["Traced squares"];
    answers = [path.join("-")];
    prompt =
      "Find " +
      word +
      " in one straight line, horizontally, vertically or diagonally. Tap its letters in order.";
  } else if (game === "mosaic" && tier > 0) {
    columns = tier === 2 ? 4 : 3;
    const rows = 2;
    const names = shuffle(["Ruby", "Sage", "Reed", "Dune", "Fern", "Cove", "Mist", "Ash", "Rose"]).slice(0, rows * columns);
    const seams = shuffle([..."●★◆▲✚☾☀♠♣♥✦⬟"]);
    const pieces: NonNullable<Puzzle["pieces"]> = names.map(name => ({ name }));
    for (let i = 0; i < pieces.length; i++) {
      if (i % columns < columns - 1) pieces[i].right = pieces[i + 1].left = seams.pop();
      if (i + columns < pieces.length) pieces[i].bottom = pieces[i + columns].top = seams.pop();
    }
    details.pieces = shuffle(pieces);
    cells = names.map(() => "");
    answers = [names.join("-")]; labels = ["Tile order"];
    prompt = "Fit the pieces into the " + rows + " × " + columns + " board. Match each inner edge and keep blank edges on the outside.";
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
  } else if (game === "sudoku" && (tier > 0 || day >= rotationStarts)) {
    columns = sudokuSize(difficulty);
    ({ cells, labels, answers } = largerSudoku(columns, shuffle));
    const box = columns / sudokuBoxWidth(columns) + " × " + sudokuBoxWidth(columns);
    prompt = "Use 1 to " + columns + " once in each row, column and outlined " + box + " box.";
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
    const acceleration = tier === 2 ? 1 + roll(3) : 0;
    columns = 3;
    cells = Array.from({ length: 6 }, (_, i) => {
      const v = n;
      n += b + i * (c + tier * 2) + acceleration * i * (i - 1) / 2;
      return String(v);
    });
    answers = cells.slice(-2);
    cells.splice(-2, 2, "?", "?");
    labels = ["Fifth number", "Sixth number"];
    prompt =
      tier === 2 ? "Compare successive gaps, then their differences. Complete the sequence." : "The gaps grow by the same amount each time. Complete the sequence.";
  } else if (game === "route") {
    cells = shuffle("ABCDEFGHIJKLMNOP".split(""));
    let pos = roll(16);
    const start = pos,
      moves = [];
    const trail = [start];
    for (let i = 0; i < 5 + tier * 3; i++) {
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
    ]).slice(0, 4 + tier * 2);
    columns = cells.length / 2;
    const positions = [1, 3, 5, 7].slice(0, 2 + tier);
    labels = positions.map(i => ["Second tile", "Fourth tile", "Sixth tile", "Eighth tile"][(i - 1) / 2]);
    answers = positions.map(i => cells[i]);
    prompt = "Read the " + cells.length + " tiles, then cover them and recall " + positions.length + " positions.";
  } else if (game === "focus") {
    const marks = shuffle(day >= "2026-12-16" ? ["fox", "owl", "frog", "rabbit"] : ["◈", "◇", "◆", "○"]);
    columns = 5;
    if (day < "2026-12-17") {
      cells = shuffle([
        ...Array(roll(5) + 3).fill(marks[0]),
        ...Array(roll(6) + 3).fill(marks[1]),
        ...Array(8 + tier * 4).fill(marks[2]),
        ...Array(4 + tier * 3).fill(marks[3]),
      ]);
      if (day === "2026-12-16") {
        // Keep all target indices on already-started boards for the rollout day.
        columns = cells.length <= 36 ? 6 : 8;
        while (cells.length < columns * columns) cells.push(marks[2 + roll(2)]);
      }
    } else {
      columns = 4 + tier * 2;
      const area = columns * columns;
      const symbols = Array.from({length:area}, (_,i) => marks[i < 4 ? i : roll(4)]);
      cells = shuffle(symbols);
    }
    labels = ["Marked squares"];
    answers = [cells.flatMap((symbol, i) => marks.slice(0, 2).includes(symbol) ? [i] : []).join("-")];
    prompt = "Mark every " + marks[0] + " and " + marks[1] + ". Tap a marked tile again to clear it.";
  } else if (game === "knight") {
    columns = 6;
    const start = roll(columns ** 2);
    cells = Array.from({ length: columns ** 2 }, (_, i) =>
      i === start ? "♞" : knightLabel(i),
    );
    const paths = knightPaths(start, columns, cells.length);
    const reachable = cells.flatMap((_, i) => paths[i].length === tier + 2 ? [i] : []);
    answers = [
      reachable
        .map((i) => cells[i])
        .sort()
        .join(""),
    ];
    labels = ["Reachable squares"];
    const jumps = tier + 1;
    prompt = "Start at " + knightLabel(start) + " (♞). Find all " + reachable.length + " landing squares whose shortest route takes exactly " +
      jumps + (jumps === 1 ? " jump." : " jumps.") + " Each jump goes two squares straight and one sideways. Tap the landing squares, then check your moves.";
  } else if (game === "outlier") {
    const groups = tier ? [
      ["Viola", "Cello", "Violin", "Harp", "Lute"], ["Oboe", "Flute", "Bassoon", "Piccolo", "Clarinet"],
      ["Basalt", "Granite", "Pumice", "Obsidian", "Gabbro"], ["Slate", "Marble", "Quartzite", "Gneiss", "Schist"],
    ] : [
      ["Tulip", "Daisy", "Iris", "Lily"],
      ["Silver", "Gold", "Copper", "Iron"],
      ["Flute", "Organ", "Banjo", "Cello"],
      ["Mint", "Sage", "Dill", "Basil"],
      ["Cedar", "Pine", "Birch", "Maple"],
    ];
    const [base, odd] = shuffle(groups);
    const outsider = shuffle([...odd])[0];
    cells = shuffle([...shuffle([...base]).slice(0, tier === 2 ? 5 : 3), outsider]);
    columns = 2;
    answers = [outsider];
    labels = ["Odd word"];
    prompt =
      "All but one belong to the same group. Tap the word outside it.";
  } else if (game === "mirror") {
    columns = 4;
    cells = shuffle("ABCDEFGHIJKLMNOP".split(""));
    const start = roll(16),
      horizontal = roll(2);
    let end = horizontal
      ? (3 - Math.floor(start / 4)) * 4 + (start % 4)
      : Math.floor(start / 4) * 4 + 3 - (start % 4);
    if (tier) {
      const diagonal = (start % 4) * 4 + Math.floor(start / 4);
      end = tier === 1 ? diagonal : Math.floor(diagonal / 4) * 4 + 3 - diagonal % 4;
    }
    labels = ["Reflected tile"];
    answers = [cells[end]];
    prompt = tier ? "Start at " + cells[start] + ". Reflect across the diagonal from top left to bottom right" +
      (tier === 2 ? ", then reflect that result across the vertical centre line." : ".") + " Tap the final tile." :
      "Start at " +
      cells[start] +
      ". Fold the board across its " +
      (horizontal ? "horizontal" : "vertical") +
      " centre line. Tap the tile that meets your start.";
  } else if (game === "cipher") {
    const word = shuffle(tier === 2 ? ["JOURNEY", "COMPASS", "LANTERN", "QUARTET"] : tier === 1 ? ["BRIDGE", "POCKET", "VIOLET", "FOREST"] : [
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
      shift = roll(8) + 1 + tier * 7;
    cells = [...word].map((c) =>
      String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + shift) % 26)),
    );
    columns = word.length;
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
    if (tier) {
      const discard = tier * 2, batches = tier + 1;
      cells[0] += " Discard " + discard + " damaged parts. How many usable parts remain?";
      cells[1] += " Combine " + batches + " such remaining piles. How many cards altogether?";
    }
    labels = ["1 · Parts", "2 · Cards", "3 · Larger integer"];
    answers = [String(step * factor - tier * 2), String(3 * x * (tier + 1)), String(x + 1)];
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
    if (tier) cells = [
      (tier + 2) + " suns + 2 moons = " + ((tier + 2) * sun + 2 * moon),
      "1 sun + " + (tier + 1) + " moons = " + (sun + (tier + 1) * moon),
    ];
    labels = ["Value of one sun", "Value of one moon"];
    answers = [String(sun), String(moon)];
    prompt = "Each symbol keeps the same value in both equations.";
  }
  if (["sequence", "logic", "sprint"].includes(game)) {
    details.choices = answers.map(value => {
      const n = Number(value);
      const offsets = shuffle([-5,-4,-3,-2,-1,1,2,3,4,5].filter(offset => n + offset >= 0));
      return shuffle([value, ...offsets.slice(0,tier === 2 ? 5 : 3).map(offset => String(n + offset))]);
    });
  } else if (game === "memory") {
    details.choices = labels.map(() => shuffle([...cells]));
  } else if (game === "cipher" || game === "bridge") {
    const letters = [...answers[0]];
    const extra = shuffle([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].filter(letter => !letters.includes(letter)));
    details.rack = shuffle([...letters, ...extra.slice(0, 8 + tier * 2 - letters.length)]);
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

// Keep rounds issued before the rotation change reproducible for saved results.
const rotationStarts = "2026-12-17";
function boardIdentity(game: GameId, puzzle: Puzzle) {
  if (puzzle.skill) {
    const { cells, columns, goal, target } = puzzle.skill;
    return JSON.stringify([cells, columns, goal, target]);
  }
  if (game === "sudoku") return puzzle.cells.map(value => value ? "1" : "0").join("");
  if (game === "knight") return String(puzzle.cells.indexOf("♞"));
  if (game === "bridge") return [...puzzle.cells].sort().join("|");
  return JSON.stringify([puzzle.cells, puzzle.prompt, puzzle.rowTotals, puzzle.columnTotals, puzzle.pieces]);
}

export function dailyGame(day: string, game: GameId, difficulty: GameLevel = "Easy") {
  const board = generateGame(day, game, difficulty);
  const daysSinceLaunch = (Date.parse(day) - Date.parse(rotationStarts)) / 86400000;
  if (daysSinceLaunch < 0 || daysSinceLaunch % 2 !== 0) return board;

  // Alternating dates check both fixed neighbours. This works without stored state
  // even when a student changes difficulty, skips a day, or resumes on another device.
  const neighbours = new Set<string>();
  for (const adjacent of [offsetDay(day, -1), offsetDay(day, 1)]) {
    for (const level of gameLevels) neighbours.add(boardIdentity(game, generateGame(adjacent, game, level).puzzle));
  }
  let candidate = board;
  for (let variant = 1; variant <= 128; variant++) {
    if (!neighbours.has(boardIdentity(game, candidate.puzzle))) return candidate;
    candidate = generateGame(day, game, difficulty, variant);
  }
  if (!neighbours.has(boardIdentity(game, candidate.puzzle))) return candidate;
  throw new Error("Could not generate a distinct daily board.");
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

export function reviewDailyGame(day: string, game: GameId, form: FormData, difficulty: GameLevel = "Easy"): GameAnswer[] | null {
  const { puzzle, answers } = dailyGame(day, game, difficulty);
  if (puzzle.skill) {
    const trail = form.get("answer0");
    if (typeof trail !== "string" || trail.length > 12000 || !/^\d{1,3}(?:-\d{1,3})*$/.test(trail)) return null;
    let state = initialTurn(puzzle.skill);
    const moves = trail.split("-");
    if (moves.length > 3000) return null;
    for (const move of moves) {
      if (state.done) return null;
      state = playTurn(puzzle.skill,state,Number(move));
    }
    return state.done ? [{label:"Board solved", chosen:moves.length+" taps", expected:"Goal reached", correct:true}] : null;
  }
  const review: GameAnswer[] = [];
  for (const [i, expected] of answers.entries()) {
    const field = form.get("answer" + i);
    if (typeof field !== "string" || !field.trim() || field.length > 512) return null;
    const chosen = field.trim();
    if (game === "sequence" && !/^\d{1,8}$/.test(chosen)) return null;
    if (game !== "sequence" && puzzle.choices && !puzzle.choices[i].includes(chosen)) return null;
    if (puzzle.rack && chosen.length !== expected.length) return null;
    if (game === "route" || game === "hunt" || game === "focus") {
      const indices = chosen.split("-");
      if (indices.some(v => !/^\d+$/.test(v) || Number(v) >= puzzle.cells.length)) return null;
      if (game !== "focus" && indices.length !== expected.split("-").length) return null;
    }
    const correct = chosen === expected;
    if ((game === "sudoku" || game === "climb") && !correct) return null;
    review.push({
      label: game === "sprint" ? puzzle.cells[i] : puzzle.labels[i],
      chosen: boardAnswer(game, puzzle, chosen),
      expected: boardAnswer(game, puzzle, expected),
      correct,
    });
  }
  return review;
}
