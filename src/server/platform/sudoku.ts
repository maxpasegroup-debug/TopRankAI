import { sudokuBoxWidth } from "@/shared/brain-games";

/** Count only up to two solutions, using the most constrained empty square first. */
export function sudokuSolutions(cells: number[], size: number) {
  const boxWidth = sudokuBoxWidth(size);
  const boxHeight = size / boxWidth;
  const rows = Array<number>(size).fill(0), cols = [...rows], boxes = [...rows];
  const all = (1 << size) - 1;
  const box = (i: number) => Math.floor(Math.floor(i / size) / boxHeight) * (size / boxWidth) + Math.floor(i % size / boxWidth);
  const grid = [...cells];
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i]) continue;
    const bit = 1 << (grid[i] - 1), r = Math.floor(i / size), c = i % size, b = box(i);
    if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
    rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
  }
  function search(): number {
    let best = -1, candidates = 0, fewest = size + 1;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]) continue;
      const options = all & ~(rows[Math.floor(i / size)] | cols[i % size] | boxes[box(i)]);
      if (!options) return 0;
      let count = 0;
      for (let bits = options; bits; bits &= bits - 1) count++;
      if (count < fewest) { best = i; candidates = options; fewest = count; }
    }
    if (best === -1) return 1;
    const r = Math.floor(best / size), c = best % size, b = box(best);
    let total = 0;
    for (let bits = candidates; bits && total < 2; bits &= bits - 1) {
      const bit = bits & -bits;
      grid[best] = 32 - Math.clz32(bit);
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      total += search();
      rows[r] ^= bit; cols[c] ^= bit; boxes[b] ^= bit;
      grid[best] = 0;
    }
    return Math.min(2, total);
  }
  return search();
}

export function largerSudoku(size: number, shuffle: <T>(values: T[]) => T[]) {
  const boxWidth = sudokuBoxWidth(size), boxHeight = size / boxWidth;
  const indices = (n: number) => Array.from({ length: n }, (_, i) => i);
  const permuteBands = (span: number) => shuffle(indices(size / span))
    .flatMap(band => shuffle(indices(span)).map(i => band * span + i));
  const rows = permuteBands(boxHeight), cols = permuteBands(boxWidth);
  const digits = shuffle(indices(size).map(i => i + 1));
  const solution = rows.flatMap(r => cols.map(c => digits[(r * boxWidth + Math.floor(r / boxHeight) + c) % size]));
  const grid = [...solution];
  let remaining = size === 4 ? 7 : size === 6 ? 18 : size === 8 ? 37 : 47;
  for (const i of shuffle(indices(grid.length))) {
    grid[i] = 0;
    if (sudokuSolutions(grid, size) === 1) remaining--;
    else grid[i] = solution[i];
    if (!remaining) break;
  }
  const holes = indices(grid.length).filter(i => !grid[i]);
  return {
    cells: grid.map(n => n ? String(n) : ""),
    answers: holes.map(i => String(solution[i])),
    labels: holes.map(i => "Row " + (Math.floor(i / size) + 1) + ", column " + (i % size + 1)),
  };
}
