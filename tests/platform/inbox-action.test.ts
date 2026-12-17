import { beforeEach, describe, expect, it, vi } from "vitest";
import { changeInbox } from "@/server/actions/read-feedback";

const mock = vi.hoisted(() => ({ role: vi.fn(), update: vi.fn() }));
vi.mock("@/server/auth/session", () => ({ requireRole: mock.role }));
vi.mock("@/server/db", () => ({ prisma: { helpRequest: { updateMany: mock.update } } }));
vi.mock("@/server/operations/service", () => ({ respondToHelp: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  mock.update.mockResolvedValue({ count: 2 });
});
describe("Admin feedback inbox", () => {
  it("requires an administrator before clearing or restoring records", async () => {
    mock.role.mockRejectedValue(new Error("Denied"));
    for (const restore of [false, true]) {
      await expect(changeInbox({ restore, selection: { mode: "selected", ids: ["a"] } })).rejects.toThrow("Denied");
    }
    expect(mock.role).toHaveBeenCalledWith(["PLATFORM_ADMIN"]);
    expect(mock.update).not.toHaveBeenCalled();
  });
  it("clears only the filtered category through the displayed time", async () => {
    const through = "2026-12-17T04:00:00.000Z";
    expect(await changeInbox({ category: "EVA_SUPPORT", restore: false, selection: { mode: "all", through } })).toBe(2);
    expect(mock.update).toHaveBeenCalledWith({
      where: { category: "EVA_SUPPORT", adminClearedAt: null, createdAt: { lte: new Date(through) } },
      data: { adminClearedAt: expect.any(Date) },
    });
  });
  it("restores just the selected inbox entries without changing their replies", async () => {
    await changeInbox({ restore: true, selection: { mode: "selected", ids: ["a", "b"] } });
    expect(mock.update).toHaveBeenCalledWith({
      where: { category: { not: null }, adminClearedAt: { not: null }, id: { in: ["a", "b"] } },
      data: { adminClearedAt: null },
    });
  });
  it("rejects empty and oversized selections", async () => {
    for (const ids of [[], Array(26).fill("a")]) {
      await expect(changeInbox({ restore: false, selection: { mode: "selected", ids } })).rejects.toThrow();
    }
    expect(mock.update).not.toHaveBeenCalled();
  });
});
