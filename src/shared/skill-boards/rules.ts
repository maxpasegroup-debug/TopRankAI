import { equal, neighbours, swap, type SkillBoard, type Turn } from "./types";

export function region(cells: number[], columns: number) {
  const seen = new Set([0]);
  for (const tile of seen)
    for (const next of neighbours(tile, columns, cells.length)) {
      if (cells[next] === cells[0]) seen.add(next);
    }
  return [...seen];
}

// Flowers sit on a circle. Chords cross when their endpoints alternate.
export function crossings(flowers: number[]) {
  let count = 0;
  for (let n = 1; n < flowers.length; n++) {
    const a = flowers.indexOf(n - 1),
      b = flowers.indexOf(n);
    const between = (p: number) => p > Math.min(a, b) && p < Math.max(a, b);
    for (let m = n + 2; m < flowers.length; m++) {
      if (between(flowers.indexOf(m - 1)) !== between(flowers.indexOf(m)))
        count++;
    }
  }
  return count;
}
export function attacks(a: number, b: number, columns: number) {
  const dx = Math.abs((a % columns) - (b % columns)),
    dy = Math.abs(Math.floor(a / columns) - Math.floor(b / columns));
  return dx === 0 || dy === 0 || dx === dy;
}
export const directions = ["↑", "→", "↓", "←"];
export function step(tile: number, dir: number, width: number, length: number) {
  const next = tile + [-width, 1, width, -1][dir];
  return neighbours(tile, width, length).includes(next) ? next : -1;
}
export function waterPath(board: SkillBoard, pipes: number[]) {
  const visited = new Set([board.goal[0]]);
  if (!(pipes[board.goal[0]] & 8)) return [];
  for (const tile of visited) {
    for (let d = 0; d < 4; d++) {
      const to = step(tile, d, board.columns, pipes.length);
      if (to >= 0 && pipes[tile] & (1 << d) && pipes[to] & (1 << (d + 2) % 4))
        visited.add(to);
    }
  }
  return [...visited];
}
export const rotated = (mask: number) => ((mask << 1) & 15) | (mask >> 3);
export function groups(cells: number[], capacity: number) {
  return Array.from({ length: cells.length / capacity }, (_, i) =>
    cells.slice(i * capacity, (i + 1) * capacity).filter((v) => v >= 0),
  );
}
export function jugMove(cells: number[], capacities: number[], action: number) {
  const water = [...cells],
    i = action % 2,
    j = 1 - i;
  if (action < 2) water[i] = capacities[i];
  else if (action < 4) water[i] = 0;
  else {
    const pour = Math.min(water[i], capacities[j] - water[j]);
    water[i] -= pour;
    water[j] += pour;
  }
  return water;
}
export function playTurn(b: SkillBoard, t: Turn, i: number): Turn {
  if (t.done || !Number.isInteger(i) || i < 0) return t;
  const c = t.cells,
    n = c.length,
    col = b.columns,
    pick = t.picked[0];
  const result = (
    cells: number[],
    done = false,
    picked: number[] = [],
    message = "",
  ): Turn => ({ cells, done, picked, message });
  const fail = (message: string) => ({ ...t, message });
  const won = (cells: number[]) => result(cells, equal(cells, b.goal));
  switch (b.game) {
    case "pairs": {
      if (i >= n || c[i] < 0) return t;
      if (t.picked.length !== 1) return result(c, false, [i]);
      if (pick === i) return t;
      if (c[pick] !== c[i])
        return result(
          c,
          false,
          [pick, i],
          "Different animals. Turn over another card.",
        );
      const next = [...c];
      next[i] = ~c[i];
      next[pick] = ~c[pick];
      return result(
        next,
        next.every((v) => v < 0),
        [],
        "Pair found!",
      );
    }
    case "frogs": {
      const empty = c.indexOf(0),
        direction = c[i] === 1 ? 1 : -1;
      const delta = (empty - i) * direction;
      if (!c[i] || (delta !== 1 && delta !== 2))
        return fail("Follow the frog’s arrow into the empty pad.");
      return won(swap(c, i, empty));
    }
    case "towers": {
      if (i > 2) return t;
      const disk = c.indexOf(i);
      if (pick === undefined) return disk < 0 ? t : result(c, false, [i]);
      if (pick === i) return result(c);
      const moving = c.indexOf(pick);
      if (disk >= 0 && disk < moving)
        return fail("Only a smaller shell can rest on top.");
      const next = [...c];
      next[moving] = i;
      return won(next);
    }
    case "burrow":
    case "parcel": {
      const pos = c.indexOf(2);
      if (!neighbours(pos, col, n).includes(i) || c[i] === 1)
        return fail("Choose an open square beside you.");
      const next = [...c];
      if (c[i] === 3) {
        const beyond = i + i - pos;
        if (!neighbours(i, col, n).includes(beyond) || c[beyond] !== 0)
          return fail("The crate needs an empty square behind it.");
        next[beyond] = 3;
      }
      next[pos] = 0;
      next[i] = 2;
      return result(next, next[b.target] === (b.game === "parcel" ? 3 : 2));
    }
    case "slide": {
      const blank = c.indexOf(-1);
      if (!neighbours(blank, col, n).includes(i))
        return fail("Slide a stamp beside the empty slot.");
      return won(swap(c, blank, i));
    }
    case "fireflies": {
      if (i >= n) return t;
      const next = [...c];
      for (const j of [i, ...neighbours(i, col, n)]) next[j] = 1 - next[j];
      return result(
        next,
        next.every((v) => v === 1),
      );
    }
    case "flood": {
      const colour = i - n;
      if (colour < 0 || colour >= b.art.length || colour === c[0]) return t;
      const next = [...c];
      for (const tile of region(c, col)) next[tile] = colour;
      return result(
        next,
        next.every((v) => v === colour),
      );
    }
    case "strings": {
      if (i >= n) return t;
      if (pick === undefined) return result(c, false, [i]);
      const next = swap(c, pick, i);
      return result(next, crossings(next) === 0);
    }
    case "jars": {
      if (i < n || i >= n + 6) return t;
      const next = jugMove(c, b.goal, i - n);
      return result(next, next.includes(b.target));
    }
    case "shells": {
      const take = i + 1;
      if (take > 3 || take > c[0] || c[0] === 0) return t;
      const left = c[0] - take;
      if (!left) return result([0], true, [], "You picked up the last shell.");
      const crab = Math.min(left, left % 4 || 1);
      return result(
        [left - crab],
        false,
        [],
        left === crab
          ? "The crab took the last shell. Undo your move and try a different number."
          : "The crab took " + crab + ".",
      );
    }
    case "roost": {
      const stacks = groups(c, b.target);
      if (i >= stacks.length) return t;
      if (pick === undefined)
        return stacks[i].length ? result(c, false, [i]) : t;
      if (pick === i) return result(c);
      const bird = stacks[pick].at(-1)!;
      if (
        stacks[i].length === b.target ||
        (stacks[i].length && stacks[i].at(-1) !== bird)
      )
        return fail("Choose an empty branch or one ending in the same bird.");
      stacks[pick].pop();
      stacks[i].push(bird);
      const next = stacks.flatMap((stack) => [
        ...stack,
        ...Array(b.target - stack.length).fill(-1),
      ]);
      return result(
        next,
        stacks.every(
          (s) =>
            !s.length || (s.length === b.target && s.every((v) => v === s[0])),
        ),
      );
    }
    case "queens": {
      if (i >= n || b.cells[i]) return t;
      if (!c[i] && c.some((v, j) => v && attacks(i, j, col)))
        return fail(
          "Another crown can reach this square. Try a different row, column or diagonal.",
        );
      const next = [...c];
      next[i] = 1 - next[i];
      return result(next, next.filter(Boolean).length === col);
    }
    case "ice": {
      const d = i - n;
      if (d < 0 || d > 3) return t;
      const pos = c.indexOf(2);
      let end = pos;
      for (
        let next = step(end, d, col, n);
        next >= 0 && c[next] !== 1;
        next = step(end, d, col, n)
      ) {
        end = next;
      }
      if (end === pos) return fail("There is ice directly in that direction.");
      return result(swap(c, pos, end), end === b.target);
    }
    case "pipes": {
      if (i >= n || !c[i]) return t;
      const next = [...c];
      next[i] = rotated(c[i]);
      return result(
        next,
        Boolean(next[b.target] & 2) && waterPath(b, next).includes(b.target),
      );
    }
    case "scale": {
      if (i === n)
        return { ...t, picked: [-1], message: "Choose the pearl you think is heavier." };
      if (i >= n) return t;
      if (pick === -1)
        return result(
          c,
          i === b.target,
          [],
          i === b.target
            ? "You found the heavy pearl."
            : "That pearl is the usual weight. Weigh another pair.",
        );
      if (pick === undefined) return result(c, false, [i]);
      if (i === pick) return result(c);
      const tip = Number(i === b.target) - Number(pick === b.target);
      return {
        ...result(c, false, [], tip
          ? "Pearl " + (b.target + 1) + " is heavier."
          : "Pearls " + (pick + 1) + " and " + (i + 1) + " weigh the same."),
        weighing: {left:pick, right:i, tip},
      };
    }
    case "recipe": {
      if (i >= n || c[i]) return t;
      const missing = c.findIndex(
        (v, j) => !v && Boolean(b.goal[i] & (1 << j)),
      );
      if (missing >= 0) return fail("First finish " + b.art[missing] + ".");
      const next = [...c];
      next[i] = 1;
      return result(next, next.every(Boolean), [...t.picked, i]);
    }
    case "flipstack": {
      if (i < 1 || i >= n) return t;
      return won([...c.slice(0, i + 1).reverse(), ...c.slice(i + 1)]);
    }
    case "trio": {
      if (i >= n) return t;
      const picked = t.picked.includes(i)
        ? t.picked.filter((j) => j !== i)
        : [...t.picked, i];
      if (picked.length < 3) return result(c, false, picked);
      const cards = picked.map((j) => c[j]);
      const valid = [
        cards.map((v) => v % 3),
        cards.map((v) => Math.floor(v / 3)),
      ].every((row) => new Set(row).size !== 2);
      return result(
        c,
        valid,
        valid ? picked : [],
        valid ? "Trio found!" : "Two match and one differs. Try another trio.",
      );
    }
    case "domino": {
      if (i >= n || c[i] < 0) return t;
      const left = Math.floor(c[i] / 10),
        right = c[i] % 10,
        open = t.picked.at(-1) ?? b.target;
      if (left !== open && right !== open)
        return fail("Match the animal at the open end of the trail.");
      const next = [...c];
      next[i] = -1;
      return result(
        next,
        next.every((v) => v < 0),
        [...t.picked, left === open ? right : left],
      );
    }
  }
}
