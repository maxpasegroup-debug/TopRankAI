import type { SkillGame } from "@/shared/skill-catalogue";
import {
  animals,
  equal,
  initialTurn,
  neighbours,
  swap,
  type SkillBoard,
} from "@/shared/skill-boards/types";
import {
  attacks,
  crossings,
  jugMove,
  playTurn,
  rotated,
  step,
} from "@/shared/skill-boards/rules";

type Roll = (max: number) => number;
const range = (size: number) => Array.from({ length: size }, (_, i) => i);
function shuffle<T>(items: T[], roll: Roll) {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = roll(i + 1);
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
function search<T>(
  start: T,
  next: (v: T) => [number, T][],
  goal: (v: T) => boolean,
) {
  const queue = [{ value: start, moves: [] as number[] }],
    seen = new Set([JSON.stringify(start)]);
  for (let head = 0; head < queue.length; head++) {
    const { value, moves } = queue[head];
    if (goal(value)) return moves;
    for (const [move, state] of next(value)) {
      const key = JSON.stringify(state);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({ value: state, moves: [...moves, move] });
      }
    }
  }
  return [];
}
const kitchens = [
  [
    "🍅 Tomato soup",
    "Wash tomatoes",
    "Chop tomatoes",
    "Heat broth",
    "Simmer tomatoes",
    "Blend soup",
    "Serve soup",
  ],
  [
    "🍞 Toast picnic",
    "Slice bread",
    "Toast bread",
    "Wash berries",
    "Spread jam",
    "Add berries",
    "Pack toast",
  ],
  [
    "🍙 Rice bowl",
    "Rinse rice",
    "Cook rice",
    "Wash peas",
    "Steam peas",
    "Combine rice and peas",
    "Serve bowl",
  ],
  [
    "🥕 Carrot wraps",
    "Wash carrots",
    "Grate carrots",
    "Warm wraps",
    "Fill wraps",
    "Roll wraps",
    "Pack lunch",
  ],
  [
    "🍎 Apple tart",
    "Wash apples",
    "Slice apples",
    "Roll pastry",
    "Fill pastry",
    "Bake tart",
    "Cool tart",
  ],
];
// Return a legal demonstration for the generated board. Other winning move sequences are accepted.
export function skillGame(game: SkillGame, tier: number, roll: Roll) {
  const b: SkillBoard = {
    game,
    columns: 3,
    cells: [],
    goal: [],
    art: shuffle(animals, roll),
    target: 0,
    clue: "",
  };
  const moves: number[] = [];
  const pick = <T>(array: T[]) => array[roll(array.length)];
  const size = 3 + tier;
  const gridSize = 4 + 2 * tier;
  switch (game) {
    case "pairs": {
      const pairs = 4 + tier * 2;
      b.cells = shuffle([...range(pairs), ...range(pairs)], roll);
      b.columns = 4;
      for (let i = 0; i < pairs; i++)
        moves.push(b.cells.indexOf(i), b.cells.lastIndexOf(i));
      b.clue =
        "Find all " + pairs + " animal pairs. Turn over two leaves at a time.";
      break;
    }
    case "frogs": {
      const right = 2 + tier,
        left = 3 - (tier % 2);
      b.cells = [...Array(right).fill(1), 0, ...Array(left).fill(2)];
      b.goal = [...Array(left).fill(2), 0, ...Array(right).fill(1)];
      b.columns = b.cells.length;
      const path = search(
        b.cells,
        (c) =>
          c.flatMap((v, i): [number, number[]][] => {
            const delta = (c.indexOf(0) - i) * (v === 1 ? 1 : -1);
            return v && (delta === 1 || delta === 2)
              ? [[i, swap(c, i, c.indexOf(0))]]
              : [];
          }),
        (c) => equal(c, b.goal),
      );
      const skip = roll(Math.min(4, path.length - 2));
      for (const i of path.slice(0, skip))
        b.cells = swap(b.cells, i, b.cells.indexOf(0));
      moves.push(...path.slice(skip));
      b.clue = "Trade banks. Move each frog in the direction of its arrow.";
      break;
    }
    case "towers": {
      const end = roll(3),
        other = (end + 1 + roll(2)) % 3;
      b.target = end;
      b.goal = Array(size).fill(end);
      b.cells = Array(size).fill(other);
      const transfer = (disks: number, from: number, to: number) => {
        if (!disks) return;
        const spare = 3 - from - to;
        transfer(disks - 1, from, spare);
        moves.push(from, to);
        transfer(disks - 1, spare, to);
      };
      transfer(size, other, end);
      const skip = roll(size);
      for (let i = 0; i < skip; i++) {
        const [from, to] = moves.splice(0, 2);
        b.cells[b.cells.indexOf(from)] = to;
      }
      b.clue =
        "Move all " +
        size +
        " shells to tower " +
        (end + 1) +
        ", marked with the flag.";
      break;
    }
    case "burrow": {
      const w = 6 + tier * 2;
      b.columns = w;
      b.cells = Array(w * w).fill(1);
      const corner = pick([0, w - 1, w * (w - 1), w * w - 1]);
      const visit = (p: number) => {
        b.cells[p] = 0;
        for (const d of shuffle(range(4), roll)) {
          const a = step(p, d, w, w * w),
            z = a < 0 ? -1 : step(a, d, w, w * w);
          if (z < 0 || b.cells[z] !== 1) continue;
          b.cells[a] = 0;
          visit(z);
        }
      };
      visit(corner);
      // The maze carves in two-cell steps. Join the far corner to the
      // nearest carved intersection on the last row of the even board.
      b.target = w * w - 1 - corner;
      const inward = b.target < w ? w : -w;
      b.cells[b.target] = 0;
      b.cells[b.target + inward] = 0;
      b.cells[corner] = 2;
      moves.push(
        ...search(
          corner,
          (p) =>
            neighbours(p, w, w * w)
              .filter((i) => b.cells[i] !== 1)
              .map((i) => [i, i]),
          (p) => p === b.target,
        ),
      );
      b.clue = "Tap the path beside the mouse to reach the cheese, or use the arrow keys.";
      break;
    }
    case "slide": {
      b.columns = 4;
      b.goal = [...range(tier === 0 ? 7 : 11), -1];
      b.cells = [...b.goal];
      let last = -1;
      for (let i = 0; i < 5 + tier * 5; i++) {
        const empty = b.cells.indexOf(-1),
          dest = pick(neighbours(empty, b.columns, b.cells.length).filter((j) => j !== last));
        b.cells = swap(b.cells, empty, dest);
        moves.unshift(empty);
        last = empty;
      }
      b.clue =
        "Restore the postcard pictured above the board by sliding one stamp at a time.";
      break;
    }
    case "fireflies": {
      const size = gridSize;
      b.columns = size;
      b.cells = Array(3 * size).fill(1);
      const taps = shuffle(range(b.cells.length), roll).slice(0, 2 + tier * 2);
      for (const i of taps) {
        for (const j of [i, ...neighbours(i, size, b.cells.length)])
          b.cells[j] = 1 - b.cells[j];
      }
      if (!b.cells.includes(0)) {
        for (const j of [0, ...neighbours(0, size, b.cells.length)])
          b.cells[j] = 0;
        moves.push(0);
      }
      moves.push(...taps);
      b.clue =
        "Light all the stars. A tap changes that star and every star directly linked to it.";
      break;
    }
    case "flood": {
      b.columns = gridSize;
      b.art = shuffle(["🐙", "🦀", "🐠", "🐚", "🪼", "🐬"], roll).slice(
        0,
        4 + tier,
      );
      b.cells = range(b.columns ** 2).map(() => roll(b.art.length));
      b.cells[b.cells.length - 1] = (b.cells[0] + 1) % b.art.length;
      let state = initialTurn(b);
      while (!state.done) {
        const counts = (cells: number[]) =>
          cells.reduce((n, v) => n + Number(v === cells[0]), 0);
        const options = range(b.art.length)
          .filter((v) => v !== state.cells[0])
          .map((v) => ({ v, state: playTurn(b, state, b.cells.length + v) }));
        // Prefer the largest connected patch after the flood.
        const connected = (c: number[]) => {
          const seen = new Set([0]);
          for (const p of seen)
            for (const j of neighbours(p, b.columns, c.length))
              if (c[p] === c[j]) seen.add(j);
          return seen.size;
        };
        options.sort(
          (a, z) =>
            connected(z.state.cells) - connected(a.state.cells) ||
            counts(z.state.cells) - counts(a.state.cells),
        );
        moves.push(b.cells.length + options[0].v);
        state = options[0].state;
      }
      b.clue =
        "Grow the reef from the flag. Choose a creature beside your reef to absorb its neighbours.";
      break;
    }
    case "strings": {
      b.goal = range(gridSize);
      b.cells = shuffle(b.goal, roll);
      if (!crossings(b.cells)) b.cells = [0, 2, 1, ...b.goal.slice(3)];
      const test = [...b.cells];
      for (let i = 0; crossings(test) && i < test.length; i++) {
        const j = test.indexOf(i);
        if (i !== j) {
          moves.push(i, j);
          [test[i], test[j]] = [test[j], test[i]];
        }
      }
      b.clue = "Swap flowers around the ring until the vines stop crossing.";
      break;
    }
    case "jars": {
      b.goal = pick(
        [
          [
            [3, 5],
            [2, 5],
            [3, 4],
          ],
          [
            [4, 7],
            [5, 8],
            [3, 7],
          ],
          [
            [5, 9],
            [7, 10],
            [6, 11],
          ],
        ][tier],
      );
      b.cells = [0, 0];
      b.target = pick(
        range(Math.max(...b.goal) - 1)
          .map((i) => i + 1)
          .filter((v) => !b.goal.includes(v)),
      );
      moves.push(
        ...search(
          b.cells,
          (c) => range(6).map((a) => [2 + a, jugMove(c, b.goal, a)]),
          (c) => c.includes(b.target),
        ),
      );
      b.clue = "Measure exactly " + b.target + " litres in either jug.";
      break;
    }
    case "shells": {
      const n = (2 + tier * 2 + roll(2)) * 4 + 1 + roll(3);
      b.cells = [n];
      let left = n;
      while (left) {
        const take = left % 4 || 1;
        moves.push(take - 1);
        left -= take;
        if (left) left -= Math.min(left, left % 4 || 1);
      }
      b.clue =
        "You and the crab share " + n + " shells. Take the last shell to win.";
      break;
    }
    case "roost": {
      b.target = 3;
      const count = tier === 2 ? 6 : 4;
      b.art = shuffle(["🦜", "🐧", "🦉", "🐤", "🦆", "🦩"], roll);
      let stacks = [
        ...range(count).map((i) => Array(b.target).fill(i) as number[]),
        [],
        [],
      ];
      for (let k = 0; k < 4 + tier * 3; k++) {
        const pairs = stacks.flatMap((s, a) =>
          s.length && (s.length === 1 || s.at(-1) === s.at(-2))
            ? stacks.flatMap((z, d) =>
                d !== a &&
                z.length < b.target &&
                (!moves.length || a !== moves[0] || d !== moves[1])
                  ? [[a, d]]
                  : [],
              )
            : [],
        );
        if (!pairs.length) break;
        const [a, d] = pick(pairs);
        stacks[d].push(stacks[a].pop()!);
        moves.unshift(d, a);
      }
      if (
        stacks.every(
          (s) =>
            !s.length || (s.length === b.target && s.every((v) => v === s[0])),
        )
      ) {
        const a = stacks.findIndex((s) => s.length > 0),
          d = stacks.findIndex((s) => s.length === 0);
        stacks[d].push(stacks[a].pop()!);
        moves.unshift(d, a);
      }
      b.cells = stacks.flatMap((s) => [
        ...s,
        ...Array(b.target - s.length).fill(-1),
      ]);
      b.columns = stacks.length / 2;
      b.clue =
        "Give every flock a full perch of its own. Tap two branches to move a bird.";
      break;
    }
    case "queens": {
      b.columns = gridSize;
      const n = b.columns;
      const arrange = (queens: number[]): number[] | undefined => {
        if (queens.length === n) return queens;
        for (const x of shuffle(range(n), roll)) {
          const i = queens.length * n + x;
          if (queens.every((j) => !attacks(i, j, n))) {
            const solved = arrange([...queens, i]);
            if (solved) return solved;
          }
        }
      };
      const queens = arrange([])!;
      b.cells = Array(n * n).fill(0);
      const anchor = pick(queens);
      b.cells[anchor] = 1;
      moves.push(...queens.filter((i) => i !== anchor));
      b.clue =
        "Place " +
        n +
        " crowns so none share a row, column or diagonal. The first crown is planted.";
      break;
    }
    case "ice": {
      const w = gridSize;
      b.columns = w;
      // Explore legal sliding stops and select a reachable fish several turns away.
      for (let attempt = 0; ; attempt++) {
        const n = w * w;
        b.cells = range(n).map(() => (roll(5) === 0 ? 1 : 0));
        const start = roll(n);
        b.cells[start] = 2;
        const paths = new Map<number, number[]>([[start, []]]);
        for (const [p, path] of paths)
          for (let d = 0; d < 4; d++) {
            let end = p;
            for (
              let j = step(end, d, w, n);
              j >= 0 && b.cells[j] !== 1;
              j = step(end, d, w, n)
            )
              end = j;
            if (!paths.has(end)) paths.set(end, [...path, n + d]);
          }
        const goals = [...paths].filter(
          ([, p]) => p.length >= (attempt < 32 ? 3 + tier : 2),
        );
        if (goals.length) {
          const [target, path] = pick(goals);
          b.target = target;
          moves.push(...path);
          break;
        }
      }
      b.clue =
        "Slide the penguin to the fish. Each glide ends against ice or the edge.";
      break;
    }
    case "pipes": {
      const w = gridSize;
      b.columns = w;
      const path = [roll(w) * w];
      const directions: number[] = [3];
      for (let x = 0; x < w; x++) {
        let y = Math.floor(path.at(-1)! / w);
        const dest = roll(w);
        while (y !== dest) {
          const d = y < dest ? 2 : 0;
          directions.push(d);
          y += y < dest ? 1 : -1;
          path.push(y * w + x);
        }
        if (x < w - 1) {
          directions.push(1);
          path.push(y * w + x + 1);
        }
      }
      directions.push(1);
      b.cells = Array(w * w).fill(0);
      b.goal = [path[0]];
      b.target = path.at(-1)!;
      path.forEach((p, i) => {
        const entry = i ? (directions[i] + 2) % 4 : 3;
        b.cells[p] = (1 << entry) | (1 << directions[i + 1]);
      });
      const chosen = shuffle(path, roll).slice(0, 2 + tier * 2);
      for (const p of chosen) {
        const initial = b.cells[p];
        b.cells[p] = rotated(initial);
        let val = b.cells[p];
        while (val !== initial) {
          moves.push(p);
          val = rotated(val);
        }
      }
      b.clue =
        "Turn the pipes to carry water from the droplet to the seedling.";
      break;
    }
    case "parcel": {
      const w = gridSize;
      b.columns = w;
      // Build a solvable delivery by pulling the crate backwards from its flag.
      const target = (1 + roll(w - 2)) * w + 1 + roll(w - 2);
      let crate = target;
      const pushes: number[] = [];
      for (let k = 0; k < 2 + tier; k++) {
        const options = range(4).filter((d) => {
          const a = step(crate, d, w, w * w);
          return (
            a >= 0 &&
            step(a, d, w, w * w) >= 0 &&
            (pushes.length === 0 || d !== (pushes[0] + 2) % 4)
          );
        });
        if (!options.length) break;
        const d = pick(options);
        crate = step(crate, d, w, w * w);
        pushes.unshift(d);
      }
      if (crate === target && pushes.length)
        crate = step(crate, (pushes.shift()! + 2) % 4, w, w * w);
      b.cells = Array(w * w).fill(0);
      b.target = target;
      const end = crate;
      let fox = pick(range(w * w).filter((i) => i !== crate));
      b.cells[fox] = 2;
      b.cells[crate] = 3;
      const used = new Set([fox, crate, target]);
      for (const reverse of pushes) {
        const behind = step(crate, reverse, w, w * w);
        const walk = search(
          fox,
          (p) =>
            neighbours(p, w, w * w)
              .filter((j) => j !== crate)
              .map((j) => [j, j]),
          (p) => p === behind,
        );
        walk.forEach((j) => used.add(j));
        moves.push(...walk, crate);
        used.add(crate);
        fox = crate;
        crate = step(crate, (reverse + 2) % 4, w, w * w);
        used.add(crate);
      }
      for (const j of shuffle(
        range(w * w).filter((i) => !used.has(i)),
        roll,
      ).slice(0, 2 + tier * 2))
        b.cells[j] = 1;
      if (end === target) throw new Error("Invalid delivery route");
      b.clue =
        "Push the crate onto the flag. Walk around it to change the direction of your push.";
      break;
    }
    case "scale": {
      b.columns = 2 + tier;
      b.cells = range(4 + tier * 2);
      b.target = roll(b.cells.length);
      for (let i = 0; i < b.cells.length; i += 2) {
        moves.push(i, i + 1);
        if (i === b.target || i + 1 === b.target) break;
      }
      moves.push(b.cells.length, b.target);
      b.clue = "Exactly one pearl is heavy. Compare pairs, then identify it.";
      break;
    }
    case "recipe": {
      const recipe = pick(kitchens);
      const count = gridSize,
        order = shuffle(range(count), roll);
      const jobs = [...recipe.slice(1, 6), "Set the table", "Pour drinks", recipe[6]];
      if (tier === 1) jobs[5] = recipe[6];
      b.art = order.map((i) => jobs[i]);
      b.cells = Array(count).fill(0);
      // Washing and heating can start independently; the displayed prerequisites define legal moves.
      const prerequisites = [[], [0], [], [1, 2], [3], tier === 2 ? [] : [4], [5], [4, 6]];
      b.goal = order.map((i) =>
        prerequisites[i].reduce((mask, j) => mask | (1 << order.indexOf(j)), 0),
      );
      moves.push(...range(count).map((i) => order.indexOf(i)));
      b.clue =
        recipe[0] +
        ". Complete the kitchen jobs after their listed preparations.";
      break;
    }
    case "flipstack": {
      b.goal = range(gridSize).map((i) => i + 1);
      b.cells = [...b.goal];
      let last = -1;
      for (let k = 0; k < 3 + tier; k++) {
        const end = pick(
          range(b.cells.length - 1)
            .map((i) => i + 1)
            .filter((i) => i !== last),
        );
        b.cells = [
          ...b.cells.slice(0, end + 1).reverse(),
          ...b.cells.slice(end + 1),
        ];
        moves.unshift(end);
        last = end;
      }
      if (equal(b.cells, b.goal)) {
        b.cells = swap(b.cells, 0, 1);
        moves.unshift(1);
      }
      b.clue =
        "Flip from the top until the pancakes grow from smallest to largest.";
      break;
    }
    case "trio": {
      b.art = shuffle(["🐞", "🐝", "🦋"], roll);
      const deck = shuffle(range(9), roll),
        count = 4 + tier * 2;
      b.columns = count / 2;
      b.cells = deck.slice(0, count);
      const triple = () => {
        for (let i = 0; i < count; i++)
          for (let j = i + 1; j < count; j++)
            for (let k = j + 1; k < count; k++) {
              const a = [b.cells[i], b.cells[j], b.cells[k]];
              if (
                [a.map((v) => v % 3), a.map((v) => Math.floor(v / 3))].every(
                  (row) => new Set(row).size !== 2,
                )
              )
                return [i, j, k];
            }
        return [];
      };
      if (!triple().length) {
        b.cells = shuffle(
          [
            0,
            4,
            8,
            ...deck.filter((v) => ![0, 4, 8].includes(v)).slice(0, count - 3),
          ],
          roll,
        );
      }
      moves.push(...triple());
      b.clue =
        "Catch three swarms. Their insects must be all the same or all different. Apply the same rule to their counts.";
      break;
    }
    case "domino": {
      const length = 4 + tier * 2,
        chain = range(length + 1).map(() => roll(4 + tier));
      b.columns = length / 2;
      b.target = chain[0];
      const path = chain
        .slice(1)
        .map((v, i) => (roll(2) ? v * 10 + chain[i] : chain[i] * 10 + v));
      const order = shuffle(range(length), roll);
      b.cells = order.map((i) => path[i]);
      moves.push(...range(length).map((i) => order.indexOf(i)));
      b.clue =
        "Use all " +
        length +
        " dominoes, starting with " +
        b.art[b.target] +
        ". Tiles turn to match automatically.";
      break;
    }
  }
  // Some scramble inverses solve early. End the demonstration at the first win.
  let state = initialTurn(b);
  const answer: number[] = [];
  for (const move of moves) {
    state = playTurn(b, state, move);
    answer.push(move);
    if (state.done) break;
  }
  if (!state.done) throw new Error("Invalid " + game + " game solution");
  return {
    puzzle: {
      skill: b,
      cells: b.cells.map(String),
      columns: b.columns,
      prompt: b.clue,
      labels: ["Completed board"],
    },
    answers: [answer.join("-")],
  };
}
