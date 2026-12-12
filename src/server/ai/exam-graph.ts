import sharp from "sharp";
import { z } from "zod";

// Models supply data only. Never accept SVG, CSS or URLs as drawing instructions.
export const graphSchema = z.object({
  kind: z.enum(["line", "bar"]),
  xLabel: z.string().trim().min(1).max(28),
  yLabel: z.string().trim().min(1).max(24),
  points: z.array(z.object({ x:z.number().min(0).max(9999), y:z.number().min(0).max(9999) })).min(2).max(8),
  alt: z.string().trim().min(5).max(650),
});
type Graph = z.infer<typeof graphSchema>;
const escapeLabel = (label: string) => label.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

export async function drawExamGraph(graph: Graph) {
  const { points, xLabel, yLabel, kind } = graphSchema.parse(graph);
  const maxY = Math.max(...points.map(p => p.y));
  const maxX = points.at(-1)!.x;
  if (!maxY || !maxX) throw new Error("Empty plot range");
  const step = Math.pow(10, Math.floor(Math.log10(maxY/4)));
  const interval = [1,2,2.5,5,10].map(n => n*step).find(n => n*5 >= maxY)!;
  const rows = Math.ceil(maxY/interval);
  const left = 154, right = 898, bottom = 510, top = 54;
  const spacing = (right-left)/points.length;
  const x = (i: number) => kind === "bar" ? left + spacing*(i+.5) : left + (right-left)*points[i].x/maxX;
  const y = (n: number) => bottom - (bottom-top)*n/(interval*rows);
  const svg = [`<svg width="960" height="650" viewBox="0 0 960 650" xmlns="http://www.w3.org/2000/svg">
    <rect width="960" height="650" fill="white"/>
    <g font-family="sans-serif" text-anchor="middle" fill="#222126" font-size="30">
    <text x="525" y="622" font-weight="bold">${escapeLabel(xLabel)}</text>
    <text transform="translate(39 282) rotate(-90)" font-weight="bold">${escapeLabel(yLabel)}</text>`];
  for (let i=0;i<=rows;i++) {
    const tick = Number((i*interval).toFixed(4));
    if ((i && !tick) || String(tick).length > 5) throw new Error("Unreadable tick");
    svg.push(`<path d="M${left},${y(tick)}H${right}" stroke="#c3ccd4" stroke-width="2"/>
      <text x="136" y="${y(tick)+10}" text-anchor="end">${tick}</text>`);
  }
  svg.push(`<path d="M${left},${top}V${bottom}H${right+12}" fill="none" stroke="#292738" stroke-width="4"/>`);
  if (kind === "line") svg.push(`<polyline points="${points.map((p,i)=>x(i)+","+y(p.y)).join(" ")}" fill="none" stroke="#036875" stroke-width="6"/>`);
  points.forEach((point,i) => {
    if (String(point.x).length > 5 || (i && (point.x <= points[i-1].x || x(i)-x(i-1)<86))) throw new Error("Overlapping x values");
    svg.push(`<path d="M${x(i)},510v10" stroke="#292738" stroke-width="4"/>
      <text x="${x(i)}" y="556">${point.x}</text>`, kind === "line"
        ? `<circle cx="${x(i)}" cy="${y(point.y)}" r="9" fill="#036875" stroke="white" stroke-width="2"/>`
        : `<rect x="${x(i)-spacing*.29}" y="${y(point.y)}" width="${spacing*.58}" height="${bottom-y(point.y)}" fill="#036875" rx="5"/>`);
  });
  svg.push("</g></svg>");
  return (await sharp(Buffer.from(svg.join(""))).png().toBuffer()).toString("base64");
}
