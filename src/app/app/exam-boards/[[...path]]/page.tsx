import { redirect } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path } = await params;
  redirect(
    "/app/dream-book" +
      (path?.[0] ? "?goal=" + encodeURIComponent(path[0]) : ""),
  );
}
