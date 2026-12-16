export function knightPaths(start: number, width: number, squares: number) {
  const paths: number[][] = Array.from({ length: squares }, () => []);
  paths[start] = [start];
  const queue = [start];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const from = queue[cursor];
    for (let to = 0; to < squares; to++) {
      const dx = Math.abs(from % width - to % width);
      const dy = Math.abs(Math.floor(from / width) - Math.floor(to / width));
      if (dx * dy !== 2 || paths[to].length) continue;
      paths[to] = [...paths[from], to];
      queue.push(to);
    }
  }
  return paths;
}
