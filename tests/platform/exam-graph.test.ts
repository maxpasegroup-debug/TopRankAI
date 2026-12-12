import { it, expect } from "vitest";
import { drawExamGraph } from "@/server/ai/exam-graph";
import sharp from "sharp";

const plot = {xLabel:"Time (s)", yLabel:"Speed (m/s)", alt:"Speed against time",
  points:[{x:0,y:0},{x:1,y:4},{x:2,y:4}]};

it.each(["line","bar"] as const)("renders a %s graph as a PNG for the reviewer and exam", async kind => {
  const image = Buffer.from(await drawExamGraph({...plot,kind}),"base64");
  expect(await sharp(image).metadata()).toMatchObject({format:"png",width:960,height:650});
}, 20_000);
it("rejects ambiguous or overlapping axes",async () => {
  await expect(drawExamGraph({...plot,kind:"line",points:[{x:1,y:3},{x:1,y:5}]})).rejects.toThrow();
});
