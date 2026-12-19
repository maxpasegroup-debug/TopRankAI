import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/server/auth/session";
import { handleStudent } from "@/server/mobile/student";
import { goalTitle } from "@/shared/studio-plan";

const update = vi.hoisted(() => vi.fn());
vi.mock("@/server/db", () => ({ prisma: { studentProfile: { update } } }));
vi.mock("@/server/platform/studio-dreams", () => ({
  getDreamBook: async () => ({
    dreams: [
      { code: "NEET", title: "My personal goal", target: { examId: "medicine", parts: [] } },
      { code: "KERALA_PSC", target: { examId: "govt", parts: [] } },
      { code: "AISSEE" },
    ],
    options: [
      {code: "NEET", name: "Medical entrance", category: "medical-health", parts: []},
      {code: "KERALA_PSC", name: "Kerala PSC", category: "civil-services-psc", parts: []},
      {code: "AISSEE", name: "All India Sainik Schools Entrance Examination", shortName: "AISSEE", category: "school-entrance", parts: []},
    ]
  })
}));
const call = (op: string, code?: string) => handleStudent(
  { id: "student" } as AuthUser, { op, code }, new AbortController().signal,
);
describe("mobile Dream Book", () => {
  beforeEach(() => update.mockReset());
  it("offers the same editable default goal as the website without saving it", async () => {
    expect(await call("catalogue")).toMatchObject({options: [
      {suggestedGoal: goalTitle("medical-health", "Medical entrance")},
      {suggestedGoal: "Enter public service"},
      {suggestedGoal: "Prepare for AISSEE"},
    ]});
    expect(update).not.toHaveBeenCalled();
  });
  it("persists both the chosen dream and its training exam on the student's profile", async () => {
    await call("focus", "KERALA_PSC");
    expect(update).toHaveBeenCalledWith({where: {userId: "student"}, data: {focusDreamCode: "KERALA_PSC", targetExamId: "govt"}});
    await call("focus", "AISSEE");
    expect(update).toHaveBeenLastCalledWith({where: {userId: "student"}, data: {focusDreamCode: "AISSEE", targetExamId: null}});
  });
  it("won't switch to another student's dream", async () => {
    await expect(call("focus", "NOT_SAVED")).rejects.toThrow("Choose a saved dream");
    expect(update).not.toHaveBeenCalled();
  });
});
