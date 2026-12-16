export async function readForm(request: Request, bodyLimit: number) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get("content-length")) > bodyLimit) return null;
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > bodyLimit) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), { headers: { "Content-Type": request.headers.get("content-type") || "" } }).formData();
}
