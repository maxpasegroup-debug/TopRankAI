import { createHash } from "node:crypto";
import { type GameId, type Puzzle } from "@/shared/brain-games";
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
  if (game === "sudoku") {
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
    }
    prompt =
      "Start at " +
      cells[start] +
      ". Move " +
      moves.join(", ") +
      ", one square at a time.";
    labels = ["Final letter"];
    answers = [cells[pos]];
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
    labels = marks.slice(0, 2).map((m) => "Count " + m);
    answers = marks
      .slice(0, 2)
      .map((m) => String(cells.filter((v) => v === m).length));
    prompt = "Count each target symbol. Scan one row at a time.";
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
  return {
    puzzle: { cells, labels, columns, prompt, recall: game === "memory" },
    answers,
  };
}
