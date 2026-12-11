export function pageWindow(page: number, count: number): (number | "gap")[] {
  if (count <= 3) return Array.from({ length: count }, (_, i) => i + 1);
  const middle = Math.max(2, Math.min(page, count - 1));
  const pages: (number | "gap")[] = [1];
  if (middle > 2) pages.push("gap");
  pages.push(middle);
  if (middle < count - 1) pages.push("gap");
  return [...pages, count];
}
