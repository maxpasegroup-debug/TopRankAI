import { serveMedia } from "@/server/storage/r2";

export async function GET(request: Request, { params }: {params: Promise<{key: string[]}>}) {
  const {key} = await params;
  const folder = key[0];
  if (folder !== "avatars" && folder !== "brain-covers") return new Response(null,{status:404});
  return serveMedia(key.join("/"),folder,request);
}
