import { redirect } from "next/navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const { exam } = await searchParams;
  redirect(
    "/app/dream-book" + (exam ? "?goal=" + encodeURIComponent(exam) : ""),
  );
}
