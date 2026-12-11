import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import manifest from "../../../syllabus/sources.json";
import { prisma } from "@/server/db";
import { transcribePdf } from "@/server/ai/pdf";

const maxBytes = 12 * 1024 * 1024;
function htmlText(html:string) {
  return html.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/g,"&").replace(/[ \t]+/g," ").trim();
}
async function download(raw:string,hosts:Set<string>) {
  let url = new URL(raw);
  for(let i=0;i<4;i++) {
    if(url.protocol!=="https:" || url.username || url.password || url.port || !hosts.has(url.hostname)) throw new Error("Unsupported official host");
    const response=await fetch(url,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(18000),headers:{"user-agent":"TopRankAI-SyllabusMonitor/1.0"}});
    const redirect=response.headers.get("location");
    if(response.status>=300 && response.status<400 && redirect) { await response.body?.cancel(); url=new URL(redirect,url); continue; }
    if(!response.ok || Number(response.headers.get("content-length"))>maxBytes || !response.body) {await response.body?.cancel(); throw new Error("Official document unavailable");}
    const reader=response.body.getReader(), chunks:Uint8Array[]=[];
    let total=0;
    while(true) {
      const {done,value}=await reader.read(); if(done) break;
      total+=value.byteLength; if(total>maxBytes) {await reader.cancel(); throw new Error("Official document too large");} chunks.push(value);
    }
    return {buffer:Buffer.concat(chunks),url:url.href};
  }
  throw new Error("Official document redirected too often");
}

export async function refreshExamSources(examId:string) {
  const exam=await prisma.exam.findUniqueOrThrow({where:{id:examId},select:{code:true,officialUrl:true}});
  const pinned=manifest.filter(s=>s.examCode===exam.code);
  const hosts=new Set(pinned.map(s=>new URL(s.url).hostname));
  const resources: {label:string;url:string;archived?:boolean}[]=pinned.map(s=>({...s,archived:true}));
  if(exam.officialUrl) {
    const home=new URL(exam.officialUrl);
    hosts.add(home.hostname); hosts.add(home.hostname.startsWith("www.")?home.hostname.slice(4):"www."+home.hostname);
    try {
      const index=await download(home.href,hosts), html=index.buffer.toString("utf8");
      for(const link of html.matchAll(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        const label=htmlText(link[2]).slice(0,180);
        if(!/syllabus|previous.year.*paper|question.paper|answer.key/i.test(label)) continue;
        let url:URL; try { url=new URL(link[1].replace(/&amp;/g,"&"),index.url); } catch { continue; }
        url.hash="";
        if(hosts.has(url.hostname) && !resources.some(r=>r.url===url.href) && resources.length<pinned.length+4) resources.push({label,url:url.href});
      }
    } catch { /* Try the pinned examination authority documents independently. */ }
  }
  let checked=0;
  for(const resource of resources) {
    try {
      const {buffer}=await download(resource.url,hosts), hash=createHash("sha256").update(buffer).digest("hex");
      const where={examId_url:{examId,url:resource.url}};
      const old=await prisma.syllabusSource.findUnique({where,select:{contentHash:true,content:true,status:true}});
      if(old?.contentHash===hash && old.status==="IMPORTED") { await prisma.syllabusSource.update({where,data:{fetchedAt:new Date()}}); checked++; continue; }
      const pdf=buffer.subarray(0,5).toString("ascii")==="%PDF-";
      let content="";
      if(pdf && resource.archived) {
        const slug=resource.label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80);
        const base=join(process.cwd(),"syllabus",exam.code,slug);
        try { const original=await readFile(base+".pdf"); if(original.equals(buffer)) content=await readFile(base+".txt","utf8"); } catch {}
      }
      if(pdf && !content) {
        const extracted=await transcribePdf({buffer,label:resource.label});
        if(!extracted.ok) throw new Error("PDF text unavailable");
        content=extracted.text;
      } else if(!pdf) {
        const html=buffer.toString("utf8");
        content=htmlText(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html);
      }
      if(content.length<300 || !/syllab|question|unit\s+[0-9ivx]|paper|section/i.test(content)) throw new Error("No exam content");
      const kind=/question.paper|previous.year|answer.key/i.test(resource.label)?"PYQ" as const:"SYLLABUS" as const;
      const data={label:resource.label,kind,content:content.replace(/\u0000/g,"").slice(0,480000),contentHash:hash,status:"IMPORTED" as const,fetchedAt:new Date(),format:pdf?"PDF":"HTML",error:null};
      await prisma.syllabusSource.upsert({where,create:{...where.examId_url,...data},update:data});
      checked++;
    } catch {
      await prisma.syllabusSource.upsert({where:{examId_url:{examId,url:resource.url}},create:{examId,url:resource.url,label:resource.label,status:"FAILED",error:"Latest official source check failed"},update:{error:"Latest official source check failed"}});
    }
  }
  if(!checked) throw new Error("Verified syllabus sources could not be refreshed");
}
