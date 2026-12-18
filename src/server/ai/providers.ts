import { prisma } from "@/server/db";
import { getEnv } from "@/server/env";
import { logger } from "@/server/logger";
import { z } from "zod";
import { reserveJob } from "./job-spend";
import { authorModel, economy, meteredOperation, tokenCost, type Tokens } from "./eva-policy";
import { BudgetError, reserveSpend, settleSpend, structuredScope, type Hold } from "./eva-spend";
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
  scoringKey?: string;
  system: string;
  prompt: string;
  schema: { parse: (value: unknown) => T };
  responseSchema?: ResponseSchema;
  reviewOutputSchema?: ResponseSchema;
  userId?: string | null;
  examId?: string | null;
  model?: string;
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
export function estimatedCost(model: string, usage?: Usage) {
  if(!usage) return null;
  try { return tokenCost(model,usage,100)/100_000_000; }
  catch { return null; }
}

class ProviderFailure extends Error {}
function failureStage(error:unknown) {
  if(error instanceof ProviderFailure)return error.message;
  if(error instanceof SyntaxError)return "Invalid JSON";
  if(error instanceof z.ZodError)return "Response schema mismatch";
  if(error instanceof Error && error.name==="TimeoutError")return "Provider timeout";
  if(error instanceof TypeError)return "Transport or response error";
  return "Unexpected provider response";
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
    body = {model, store:false, ...(req.officialSearchDomain ? { tools:[{type:"web_search",filters:{allowed_domains:[req.officialSearchDomain]}}], tool_choice:"required", max_tool_calls:1, include:["web_search_call.action.sources"] } : {}), instructions:system, input:[{role:"user",content}], ...(req.officialSearchDomain?{}:{text:{format:{type:"json_object"}}}),
      reasoning:{effort:"low"}, max_output_tokens:limit + 1500};
  } else {
    url = "https://api.anthropic.com/v1/messages";
    headers = {"x-api-key":key,"anthropic-version":"2023-06-01"};
    const content: object[] = [{type:"text",text:req.prompt}];
    if (req.image) content.push({type:"image",source:{type:"base64",media_type:"image/png",data:req.image}});
    body = {model,max_tokens:limit,system,messages:[{role:"user",content}],
      ...((meteredOperation(req.operation) || req.reviewOutputSchema) && {output_config:{...(meteredOperation(req.operation) ? {effort:"low"} : {}), ...(req.reviewOutputSchema && {format:{type:"json_schema",schema:req.reviewOutputSchema}})}})};
  }
  const encoded=JSON.stringify(body);
  // Reserve the actual output ceiling including the author's reasoning allowance.
  const output=provider==="openai"?limit+1500:limit;
  if(req.image && (provider!=="anthropic" || req.image.length>16_000_000))throw new BudgetError("Unsupported image input.");
  // One downsampled image, with an extra conservative input allowance.
  const payload=req.image?encoded.replace(req.image,"x".repeat(10000)):encoded;
  if(meteredOperation(req.operation)){
    if(req.officialSearchDomain)throw new BudgetError("Unpriced input");
    const scope=structuredScope(req.operation, req.userId, req.requestKey);
    meter(await reserveSpend({...scope,provider,model,payload,output}));
  } else {
    meter(await reserveJob({operation:req.operation,userId:req.userId,examId:req.examId,requestKey:req.requestKey,
      scoringKey:req.scoringKey,search:!!req.officialSearchDomain,provider,model,payload,output}));
  }
  const response = await fetch(url, {method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify(body),
    cache:"no-store",signal:AbortSignal.timeout(req.timeoutMs ?? 60000)});
  if (!response.ok) {
    const reason=await response.json().catch(()=>null);
    const code=String(reason?.error?.code??reason?.error?.type??"");
    const param=String(reason?.error?.param??"");
    const safe=[code,param].filter(x=>/^(?:invalid_request_error|rate_limit_error|insufficient_quota|invalid_value|unsupported_parameter|model_not_found|unsupported_value|max_output_tokens|response_format|reasoning\.effort|text\.format|tool_choice|max_tool_calls|tools|model)$/.test(x));
    throw new ProviderFailure([provider,"HTTP",response.status,...safe].join(" "));
  }
  const data = await response.json();
  const usage = data.usage;
  const sources: string[] = provider === "openai" && req.officialSearchDomain ? (data.output ?? []).flatMap((item: {action?: {sources?: {url: string}[]}; content?: {annotations?: {url?: string}[]}[]}) => [...(item.action?.sources ?? []).map(s => s.url), ...(item.content ?? []).flatMap(c => (c.annotations ?? []).map(a => a.url).filter(Boolean))]) : [];
  if (provider === "openai") return {incomplete:data.status==="incomplete",sources,text:(data.output ?? []).flatMap((o:{content?: {type:string;text:string}[]}) => (o.content || []).filter(c=>c.type==="output_text").map(c=>c.text)).join(""),usage: usage && {input:usage.input_tokens,output:usage.output_tokens,cached:usage.input_tokens_details?.cached_tokens ?? 0}};
  return {incomplete:data.stop_reason==="max_tokens",text:(data.content ?? []).filter((c:{type:string})=>c.type==="text").map((c:{text:string})=>c.text).join(""),usage:usage && {input:usage.input_tokens + (usage.cache_read_input_tokens || 0)+(usage.cache_creation_input_tokens||0),output:usage.output_tokens,cached:usage.cache_read_input_tokens || 0,written:usage.cache_creation_input_tokens||0}};
}

export async function generateStructured<T>(req: StructuredRequest<T>): Promise<AiResult<T>> {
  const revised=meteredOperation(req.operation);
  const env = getEnv(), review = revised || req.role === "review";
  const provider: Provider = review ? "anthropic" : "openai";
  const model = review ? economy : authorModel;
  const key = review ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY;
  if (!key || env.AI_FEATURES_ENABLED === "false") return {ok:false,code:"NOT_CONFIGURED",message:"The required EVA provider is unavailable."};
  let hold:Hold|undefined;
  let error = "No response", quota = false;
    const started = Date.now(); let usage: Usage | undefined, chars = 0, success = false;
    try {
      const response = await requestModel(provider,model,key,req,h=>{hold=h;});
      usage = response.usage; chars = response.text.length;
      if(response.incomplete)throw new ProviderFailure("Output token limit reached");
      if(!chars)throw new ProviderFailure("Empty response");
      if(!usage)throw new ProviderFailure("Missing provider usage");
      const raw = response.text.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,"");
      const value = JSON.parse(raw);
      if (req.officialSearchDomain && value.url && !response.sources?.includes(value.url)) throw new ProviderFailure("Uncited official document");
      const parsed = req.schema.parse(value);
      success = true;
      return {ok:true,data:parsed,provider,model,latencyMs:Date.now()-started};
    } catch (err) {
      if(err instanceof BudgetError)throw err;
      if(!hold)throw new BudgetError("Unable to reserve the provider budget.");
      error = failureStage(err);
      quota ||= error.includes("429");
    } finally {
      if(hold) await settleSpend(hold,usage,success);
      if(hold) try { await prisma.aIUsageLog.create({data:{provider,model,operation:req.operation,success,userId:req.userId,examId:req.examId,
        latencyMs:Date.now()-started,promptChars:req.prompt.length,responseChars:chars,inputTokens:usage?.input,outputTokens:usage?.output,
        cachedTokens:usage?.cached,estimatedUsd:usage && req.officialSearchDomain ? (estimatedCost(model,usage)??0)+0.01 : estimatedCost(model,usage),error:success?null:error}}); }
      catch { logger.warn({operation:req.operation,provider},"Could not record AI usage"); }
    }
  return {ok:false,code:quota?"QUOTA":"FAILED",message:error};
}
