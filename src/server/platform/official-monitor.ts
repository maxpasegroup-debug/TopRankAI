import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import manifest from "../../../syllabus/sources.json";
import { prisma } from "@/server/db";
import { syllabusReference } from "./official-syllabus";
import { z } from "zod";
import { directoryRecords } from "@/data/exam-directory";
import { generateStructured } from "@/server/ai/providers";
import { directoryDefaultParts } from "./patterns";
import { discoverPaperFormat } from "./discover-paper-format";
import { transcribePdf } from "@/server/ai/pdf";

function htmlText(html:string) {
  return html.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/g,"&").replace(/&#8211;|&ndash;/gi,"–").replace(/[ \t]+/g," ").trim();
}
async function download(raw:string,hosts:Set<string>,maxBytes=12 * 1024 * 1024) {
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

// Answer keys often contain only a heading and a table of Q.No / Ans pairs.
// Keep a linked notice as an index, without treating arbitrary links as documents.
export async function readPastPaper(buffer:Buffer,label:string,url:string,hosts:Set<string>) {
  const pdf=buffer.subarray(0,5).toString("ascii")==="%PDF-";
  let content:string;
  if (pdf) {
    const extracted=await transcribePdf({buffer,label});
    if(!extracted.ok) throw new Error("PDF text unavailable");
    content=extracted.text;
  } else {
    const html=buffer.toString("utf8");
    const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
    content=htmlText(main);
    if (/answer.key/i.test(label) && /answer.key/i.test(content)) {
      for (const match of main.matchAll(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        if (!/answer.key/i.test(htmlText(match[2]))) continue;
        let link:URL;
        try { link=new URL(match[1],url); } catch { continue; }
        if (link.protocol==="https:" && !link.port && !link.username && !link.password &&
            hosts.has(link.hostname) && /\.pdf$/i.test(link.pathname)) {
          return {format:"HTML",content:content+"\n"+link.href};
        }
      }
    }
  }
  const table=/answer.key/i.test(label) && /answer.key/i.test(content) &&
    /\b(?:Q\.?\s*No\.?|Question)\s*Ans/i.test(content) && /\d/.test(content);
  if (!table && (content.length<300 || !/syllab|question|unit\s+[0-9ivx]|paper|section/i.test(content))) throw new Error("No exam content");
  return {format:pdf?"PDF":"HTML",content};
}

export async function refreshExamSources(examId:string) {
  const exam=await prisma.exam.findUniqueOrThrow({where:{id:examId},select:{id:true,name:true,code:true,officialUrl:true}});
  const pinned=manifest.filter(s=>s.examCode===exam.code);
  const hosts=new Set(pinned.map(s=>new URL(s.url).hostname));
  const resources: {label:string;url:string;sha256?:string;format?:string}[]=[...pinned];
  const reference=syllabusReference(exam.code);
  if(reference && !resources.some(r=>r.url===reference.url.split("#")[0])) { resources.push(reference); hosts.add(new URL(reference.url).hostname); }
  const entry=directoryRecords.find(record=>record.code===exam.code);
  if(!reference && entry) {
    const domain=new URL(entry.officialUrl).hostname.replace(/^www\./,"");
    const previous=await prisma.syllabusSource.findFirst({where:{examId,kind:"SYLLABUS",label:{startsWith:"Official syllabus · "}},orderBy:{updatedAt:"desc"},select:{url:true,label:true}});
    const savedHost=previous ? new URL(previous.url).hostname : "";
    if(previous && (savedHost===domain || savedHost.endsWith("."+domain))) { resources.push(previous); hosts.add(savedHost); }
    else {
      const result=await generateStructured({
        operation:"official_syllabus_lookup", examId, officialSearchDomain:domain,
        system:"Search only the examination authority. Locate the latest detailed official syllabus or exam pattern for this specific exam. For a family choose its common preliminary exam and name that scope. Return the exact cited URL of the document or subject syllabus page and its title. Reject homepages, general link indexes and unrelated examinations. Return null when you cannot verify a suitable document.",
        prompt:JSON.stringify({exam:entry.name,authority:entry.authority,officialWebsite:entry.officialUrl}),
        schema:z.object({url:z.string().url().nullable(),title:z.string().max(180)}),maxOutputTokens:500,
      });
      if(result.ok && result.data.url) {
        const url=new URL(result.data.url);
        if(url.protocol==="https:" && (url.hostname===domain || url.hostname.endsWith("."+domain)) && url.pathname.length>1) {
          hosts.add(url.hostname); resources.push({label:"Official syllabus · "+result.data.title,url:url.href});
        }
      }
    }
  }
  if(exam.officialUrl) {
    const home=new URL(exam.officialUrl);
    hosts.add(home.hostname); hosts.add(home.hostname.startsWith("www.")?home.hostname.slice(4):"www."+home.hostname);
    try {
      const index=await download(home.href,hosts), html=index.buffer.toString("utf8");
      const links:{label:string;url:string}[]=[];
      for(const link of html.matchAll(/<a\b[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        const label=htmlText(link[2]).slice(0,180);
        if(!/syllabus|previous.year.*paper|question.paper|answer.key/i.test(label)) continue;
        let url:URL; try { url=new URL(link[1].replace(/&amp;/g,"&"),index.url); } catch { continue; }
        url.hash="";
        if(!reference && entry && /syllab/i.test(label)) continue;
        if(hosts.has(url.hostname) && url.protocol==="https:" && !resources.some(r=>r.url===url.href) && !links.some(r=>r.url===url.href)) links.push({label,url:url.href});
      }
      // Keep new syllabuses ahead of past papers and answer keys.
      resources.push(...links.sort((a,b)=>Number(/syllab/i.test(b.label))-Number(/syllab/i.test(a.label))).slice(0,4));
    } catch { /* Try the pinned examination authority documents independently. */ }
  }
  let checked=0;
  let missingPrimary=false;
  for(const resource of resources) {
    const kind=/question.paper|previous.year|answer.key/i.test(resource.label)?"PYQ" as const:"SYLLABUS" as const;
    try {
      // The pinned NIFT prospectus is 17 MB. Retain the smaller cap for discovered links.
      const maxBytes=resource.sha256 && resource.format==="PDF" ? 20*1024*1024 : undefined;
      const {buffer,url}=await download(resource.url,hosts,maxBytes).catch(error => {
        const alternate=new URL(resource.url);
        alternate.hostname=alternate.hostname.startsWith("www.") ? alternate.hostname.slice(4) : "www."+alternate.hostname;
        if (!hosts.has(alternate.hostname)) throw error;
        return download(alternate.href,hosts,maxBytes);
      });
      const hash=createHash("sha256").update(buffer).digest("hex");
      const where={examId_url:{examId,url:resource.url}};
      const old=await prisma.syllabusSource.findUnique({where,select:{contentHash:true,content:true,status:true}});
      if(old?.contentHash===hash && old.status==="IMPORTED" && old.content) { await prisma.syllabusSource.update({where,data:{kind,fetchedAt:new Date(),error:null}}); if(kind==="SYLLABUS") checked++; continue; }
      const pdf=buffer.subarray(0,5).toString("ascii")==="%PDF-";
      let content="";
      if(kind==="PYQ") {
        content=(await readPastPaper(buffer,resource.label,url,hosts)).content;
      } else if(pdf && resource.sha256===hash) {
        const slug=resource.label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80);
        const base=join(process.cwd(),"syllabus",exam.code,slug);
        try { content=await readFile(base+".txt","utf8"); } catch { /* Re-extract when the archived text is unavailable. */ }
      }
      if(kind==="SYLLABUS" && pdf && !content) {
        const extracted=await transcribePdf({buffer,label:resource.label});
        if(!extracted.ok) throw new Error("PDF text unavailable");
        content=extracted.text;
      } else if(kind==="SYLLABUS" && !pdf) {
        const html=buffer.toString("utf8");
        content=htmlText(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html);
      }
      if(kind==="SYLLABUS" && (content.length<300 || !/syllab|question|unit\s+[0-9ivx]|paper|section/i.test(content))) throw new Error("No exam content");
      if (resource.format==="PDF" && !pdf) throw new Error("Official PDF expected");
      const data={label:resource.label,kind,content:content.replace(/\u0000/g,"").slice(0,resource.sha256 ? 2_000_000 : 480000),contentHash:hash,status:"IMPORTED" as const,fetchedAt:new Date(),format:pdf?"PDF":"HTML",error:null};
      await prisma.syllabusSource.upsert({where,create:{...where.examId_url,...data},update:data});
      if (kind==="SYLLABUS") checked++;
    } catch (error) {
      if (resource.sha256 && kind==="SYLLABUS") missingPrimary=true;
      const message=error instanceof Error && [
        "Official document unavailable","Official document too large","Official document redirected too often",
        "PDF text unavailable","Official PDF expected","No exam content","Unsupported official host",
      ].includes(error.message) ? error.message : "Latest official source check failed";
      await prisma.syllabusSource.upsert({where:{examId_url:{examId,url:resource.url}},
        create:{examId,url:resource.url,label:resource.label,kind,status:"FAILED",error:message,
          format:resource.format??(/\.pdf$/i.test(new URL(resource.url).pathname)?"PDF":"HTML")},
        update:{kind,error:message}});
    }
  }
  // Some authorities publish the scheme in a recruitment notice separately
  // from the syllabus. Always check the scheme even when a syllabus URL failed.
  const verified = await discoverPaperFormat(exam, async url => {
    const {buffer}=await download(url, new Set([new URL(url).hostname]));
    const hash=createHash("sha256").update(buffer).digest("hex");
    if (buffer.subarray(0,5).toString("ascii")!=="%PDF-") return {text:htmlText(buffer.toString("utf8")),hash};
    const saved=await prisma.syllabusSource.findUnique({where:{examId_url:{examId,url}},select:{contentHash:true,content:true}});
    if (saved?.contentHash===hash && saved.content) return {text:saved.content,hash};
    const extracted=await transcribePdf({buffer,label:exam.name+" examination scheme"});
    if (!extracted.ok) throw new Error("Official paper format document unavailable");
    return {text:extracted.text,hash};
  });
  const hasReviewedScope = directoryDefaultParts(exam.code).some(part =>
    part.verified && part.sourceUrl && part.sections.every(section => section.scope));
  if((!checked && !verified && !hasReviewedScope) || missingPrimary) throw new Error("Verified syllabus sources could not be refreshed");
}
