export function pageWindow(page: number, count: number): (number | "gap")[] {
  if (count <= 4) return Array.from({ length: count }, (_, i) => i + 1);
  const start = Math.max(2, Math.min(page, count - 2));
  const result: (number | "gap")[] = [1];
  if (start > 2) result.push("gap");
  result.push(start, start + 1);
  if (start + 1 < count - 1) result.push("gap");
  return [...result, count];
}
