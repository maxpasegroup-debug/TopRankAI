import { extractText } from "unpdf";

// Extract official text locally. Never fabricate OCR for an image-only document.
export async function transcribePdf(input: { buffer: Buffer; label: string; timeoutMs?: number }): Promise<{ok:true;text:string}|{ok:false;message:string}> {
  if (input.buffer.length > 15 * 1024 * 1024) return {ok:false,message:"The PDF exceeds 15 MB."};
  if (input.buffer.subarray(0,5).toString("ascii")==="%PDF-") {
    try {
      const {text}=await extractText(new Uint8Array(input.buffer),{mergePages:false});
      const content=text.join("\n").replace(/\u0000/g,"").trim();
      if(content.length>=100 && content.length<=2_000_000)return {ok:true,text:content};
    } catch { /* Decline unreadable or protected sources. */ }
  }
  return {ok:false,message:"Official PDF text unavailable. Check the source or provide a text version."};
}
