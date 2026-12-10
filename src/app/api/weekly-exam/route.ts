import { prepareSunday } from "@/server/platform/weekly-exam";
import { sundayWindow } from "@/shared/sunday-exam";
export const dynamic = "force-dynamic";
export async function GET() {
  const { next } = sundayWindow();
  await prepareSunday(next);
  return Response.json(
    { examDate: next, timeZone: "Asia/Kolkata", ready: true },
    { headers: { "Cache-Control": "public, s-maxage=300" } },
  );
}
