import { setCurrentDream } from "@/server/actions/studio-dreams";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("exam");
  if (code) await setCurrentDream(code);
  redirect("/app/training");
}
