import { availableWeeklyPaper } from "@/server/platform/weekly-exam";
import { sundayWindow } from "@/shared/sunday-exam";
export const dynamic = "force-dynamic";
export async function GET() {
  const { latest, next } = sundayWindow();
  const paper = await availableWeeklyPaper(latest);
  return Response.json(
    { examDate: latest, next, generationTime: "10:00", timeZone: "Asia/Kolkata", ready: Boolean(paper) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
