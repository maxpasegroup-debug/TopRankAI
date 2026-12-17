import { prisma } from "@/server/db";
import { getEnv } from "@/server/env";
import { inventoryOnly } from "./eva-policy";

export async function drawExamFigure(description: string, examId: string) {
  if(inventoryOnly()) throw new Error("Image generation needs a verified spending envelope.");
  const env = getEnv();
  if (!env.OPENAI_API_KEY || env.AI_FEATURES_ENABLED === "false") throw new Error("Image generation is unavailable");
  const model = "gpt-image-2.6-sunburst";
  const started = Date.now();
  const prompt = "Draw this original examination diagram on a plain white background. Use precise geometry and readable labels. Do not add answers, hints or decorative text. Specification: " + description;
  let success = false;
  let usage: {input_tokens:number;output_tokens:number} | undefined;
  try {
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method:"POST", headers:{Authorization:"Bearer " + env.OPENAI_API_KEY, "Content-Type":"application/json"},
      body:JSON.stringify({model,prompt,size:"1024x1024",quality:"medium",n:1,output_format:"png"}),
      signal:AbortSignal.timeout(150000),cache:"no-store",
    });
    if (!response.ok) throw new Error("Figure provider HTTP " + response.status);
    const data = await response.json();
    usage = data.usage;
    const encoded = data.data?.[0]?.b64_json;
    if (typeof encoded !== "string" || encoded.length > 12_000_000 || !encoded.startsWith("iVBORw0KGgo")) throw new Error("Invalid exam figure");
    success = true;
    return encoded;
  } finally {
    await prisma.aIUsageLog.create({data:{examId,provider:"openai",model,operation:"exam_figure",success,latencyMs:Date.now()-started,
      inputTokens:usage?.input_tokens,outputTokens:usage?.output_tokens,promptChars:prompt.length,
      estimatedUsd:usage ? (usage.input_tokens*5+usage.output_tokens*30)/1_000_000 : null}});
  }
}
