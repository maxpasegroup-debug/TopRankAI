import { redirect } from "next/navigation";
import { MockWorkspace } from "@/components/mock/StudentMocks";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ attemptId?: string }> }) {
 const { attemptId } = await searchParams; if (!attemptId) redirect("/app/training/mocks");
 return <><MockWorkspace key={attemptId} attemptId={attemptId} /></>;
}
