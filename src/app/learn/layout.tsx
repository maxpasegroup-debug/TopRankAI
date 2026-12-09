import { requireStudyUser } from "@/server/platform/study-access";

export default async function StudyLayout({ children }: { children: React.ReactNode }) {
  await requireStudyUser();
  return children;
}
