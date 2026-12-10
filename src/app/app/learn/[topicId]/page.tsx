import { redirect } from "next/navigation";
export default async function Page({ params, searchParams }: {
  params: Promise<{ topicId: string }>;
  searchParams: Promise<{ source?: string }>;
}) {
  const [{ topicId }, { source }] = await Promise.all([params, searchParams]);
  const suffix = source ? "?" + new URLSearchParams({ source }) : "";
  redirect("/app/syllabus/" + encodeURIComponent(topicId) + suffix);
}
