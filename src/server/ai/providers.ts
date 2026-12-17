import { prisma } from "@/server/db";
import { getEnv } from "@/server/env";
import { logger } from "@/server/logger";
import { z } from "zod";
import { economy, meteredOperation, tokenCost, type Tokens } from "./eva-policy";
import { reserveSpend, settleSpend, structuredScope, type Hold } from "./eva-spend";
export type AiFailureCode = "NOT_CONFIGURED" | "FAILED" | "INVALID_RESPONSE" | "QUOTA";

export type AiResult<T> =
  | { ok: true; data: T; provider: string; model: string; latencyMs: number }
  | { ok: false; code: AiFailureCode; message: string };

export type ResponseSchema = Record<string, unknown>;

// Claude enforces the JSON shape. The original Zod schema still checks bounds locally.
export function claudeReviewSchema(schema: z.ZodType): ResponseSchema {
  const format = z.toJSONSchema(schema, { override({ jsonSchema }) {
    delete jsonSchema.minimum;
    delete jsonSchema.maximum;
    delete jsonSchema.minLength;
    delete jsonSchema.maxLength;
  } });
  delete format.$schema;
  return format;
}

type StructuredRequest<T> = {
  operation: string;
  requestKey?: string;
  system: string;
  prompt: string;
  schema: { parse: (value: unknown) => T };
  responseSchema?: ResponseSchema;
  reviewOutputSchema?: ResponseSchema;
  userId?: string | null;
  examId?: string | null;
  model?: string;
  pdf?: Buffer;
  officialSearchDomain?: string;
  role?: "author" | "review";
  image?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  attempts?: number;
};


type Provider = "openai" | "anthropic";
type Usage = Tokens;
const prices: Record<string, [number, number, number]> = {
  "gpt-6.2-sol": [2, 10, 0.10], "gpt-6.2-astra": [8,40,0.4],
  "claude-sonnet-5-5": [2,10,0.2], "claude-opus-5-5": [4,20,0.4],
};

export function estimatedCost(model: string, usage?: Usage) {
  if (usage && model===economy) return tokenCost(model,usage,100)/100_000_000;
  const price = prices[model];
  if (!price || !usage) return null;
  return ((usage.input - usage.cached) * price[0] + usage.output * price[1] + usage.cached * price[2]) / 1_000_000;
}

async function requestModel<T>(provider: Provider, model: string, key: string, req: StructuredRequest<T>, meter:(hold:Hold)=>void) {
  const shape = req.responseSchema ? "\nRequired JSON structure: " + JSON.stringify(req.responseSchema) : "";
  const system = req.system + "\nReturn a single JSON object." + shape;
  const limit = meteredOperation(req.operation) ? Math.min(3000,req.maxOutputTokens || 1000) : Math.max(1024, req.maxOutputTokens || 4096);
  let url: string, body: object, headers: Record<string,string>;
  if (provider === "openai") {
    url = "https://api.openai.com/v1/responses";
    headers = { Authorization: "Bearer " + key };
    const content: object[] = [{ type: "input_text", text: "Return the requested JSON object.\n" + req.prompt }];
    if (req.image) content.push({type:"input_image", image_url:"data:image/png;base64," + req.image});
    if (req.pdf) content.push({type:"input_file", filename:"examination.pdf", file_data:"data:application/pdf;base64," + req.pdf.toString("base64")});
    body = {model, store:false, ...(req.officialSearchDomain ? { tools:[{type:"web_search",filters:{allowed_domains:[req.officialSearchDomain]}}], tool_choice:"required", include:["web_search_call.action.sources"] } : {}), instructions:system, input:[{role:"user",content}], text:{format:{type:"json_object"}},
      reasoning:{effort:"low"}, max_output_tokens:limit + 1500};
  } else {
    url = "https://api.anthropic.com/v1/messages";
    headers = {"x-api-key":key,"anthropic-version":"2023-06-01"};
    const content: object[] = [{type:"text",text:req.prompt}];
    if (req.image) content.push({type:"image",source:{type:"base64",media_type:"image/png",data:req.image}});
    body = {model,max_tokens:limit,system,messages:[{role:"user",content}],
      ...((meteredOperation(req.operation) || req.reviewOutputSchema) && {output_config:{...(meteredOperation(req.operation) ? {effort:"low"} : {}), ...(req.reviewOutputSchema && {format:{type:"json_schema",schema:req.reviewOutputSchema}})}})};
  }
  if(meteredOperation(req.operation)){
    if(req.image || req.pdf || req.officialSearchDomain) throw new Error("Unpriced input");
    const scope=structuredScope(req.operation, req.userId, req.requestKey);
    meter(await reserveSpend({...scope,provider,model,payload:JSON.stringify(body),output:limit}));
  }
  const response = await fetch(url, {method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify(body),
    cache:"no-store",signal:AbortSignal.timeout(req.timeoutMs ?? 60000)});
  if (!response.ok) throw new Error(provider + " HTTP " + response.status);
  const data = await response.json();
  const usage = data.usage;
  const sources: string[] = provider === "openai" && req.officialSearchDomain ? (data.output ?? []).flatMap((item: {action?: {sources?: {url: string}[]}; content?: {annotations?: {url?: string}[]}[]}) => [...(item.action?.sources ?? []).map(s => s.url), ...(item.content ?? []).flatMap(c => (c.annotations ?? []).map(a => a.url).filter(Boolean))]) : [];
  if (provider === "openai") return {sources,text:(data.output ?? []).flatMap((o:{content?: {type:string;text:string}[]}) => (o.content || []).filter(c=>c.type==="output_text").map(c=>c.text)).join(""),usage: usage && {input:usage.input_tokens,output:usage.output_tokens,cached:usage.input_tokens_details?.cached_tokens ?? 0}};
  return {text:(data.content ?? []).filter((c:{type:string})=>c.type==="text").map((c:{text:string})=>c.text).join(""),usage:usage && {input:usage.input_tokens + (usage.cache_read_input_tokens || 0)+(usage.cache_creation_input_tokens||0),output:usage.output_tokens,cached:usage.cache_read_input_tokens || 0,written:usage.cache_creation_input_tokens||0}};
}

export async function generateStructured<T>(req: StructuredRequest<T>): Promise<AiResult<T>> {
  const revised=meteredOperation(req.operation);
  const env = getEnv(), review = revised || req.role === "review";
  const provider: Provider = review ? "anthropic" : "openai";
  const model = revised ? economy : review ? env.ANTHROPIC_REVIEW_MODEL : req.model || (req.operation.includes("question") ? env.OPENAI_EXAM_MODEL : env.OPENAI_MODEL);
  const key = review ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY;
  if (!key || env.AI_FEATURES_ENABLED === "false") return {ok:false,code:"NOT_CONFIGURED",message:"The required EVA provider is unavailable."};
  let hold:Hold|undefined;
  let error = "No response", quota = false;
    const started = Date.now(); let usage: Usage | undefined, chars = 0, success = false;
    try {
      const response = await requestModel(provider,model,key,req,h=>{hold=h;});
      usage = response.usage; chars = response.text.length;
      const raw = response.text.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,"");
      const value = JSON.parse(raw);
      if (req.officialSearchDomain && value.url && !response.sources?.includes(value.url)) throw new Error("Uncited official document");
      const parsed = req.schema.parse(value);
      success = true;
      return {ok:true,data:parsed,provider,model,latencyMs:Date.now()-started};
    } catch (err) {
      error = err instanceof Error && /^(openai|anthropic) HTTP \d+$/.test(err.message) ? err.message : "Incomplete, invalid or interrupted provider response";
      quota ||= error.includes("429");
    } finally {
      if(hold) await settleSpend(hold,usage,success);
      if(!revised || hold) try { await prisma.aIUsageLog.create({data:{provider,model,operation:req.operation,success,userId:req.userId,examId:req.examId,
        latencyMs:Date.now()-started,promptChars:req.prompt.length,responseChars:chars,inputTokens:usage?.input,outputTokens:usage?.output,
        cachedTokens:usage?.cached,estimatedUsd:estimatedCost(model,usage),error:success?null:error}}); }
      catch { logger.warn({operation:req.operation,provider},"Could not record AI usage"); }
    }
  return {ok:false,code:quota?"QUOTA":"FAILED",message:error};
}
