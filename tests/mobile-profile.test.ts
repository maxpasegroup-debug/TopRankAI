import { describe, it, expect, vi, afterEach } from "vitest";
import { profilePatch, changeMobilePassword } from "@/server/mobile/profile";
import { reminders, sendNativeAlert } from "@/server/mobile/notifications";
import { getPaperSchedule } from "@/server/platform/paper-schedule";
import { changeOwnPassword } from "@/server/actions/change-password";
import type { Book } from "@/server/mobile/student";

vi.mock("@/server/db",()=>({prisma:{}}));
vi.mock("@/server/platform/paper-schedule", () => ({ getPaperSchedule: vi.fn() }));
vi.mock("@/server/actions/change-password", () => ({ changeOwnPassword: vi.fn() }));
vi.mock("@/server/platform/patterns", () => ({ supportsFullPaper: () => true }));
vi.mock("@/server/platform/candidate", () => ({ partForSlot: () => "example" }));
vi.mock("@/server/actions/discovery", () => ({}));
vi.mock("@/server/platform/learning-check", () => ({ GENERAL: "general" }));
vi.mock("@/server/mobile/assessment", () => ({
  formOf: (data: Record<string, string>) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(data)) form.set(k, v);
    return form;
  },
}));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("student profile", () => {
  it("saves only the requested field and applies website conversions", () => {
    expect(profilePatch({ field: "name", value: "  Test Student  ", role: "ADMIN" })).toEqual({
      name: "Test Student",
    });
    expect(profilePatch({ field: "preferredLanguage", value: "English" })).toEqual({
      preferredLanguage: "en",
    });
    expect(profilePatch({ field: "avatarUrl", value: "" })).toEqual({ avatarUrl: null });
    expect(profilePatch({ field: "phone", value: "" })).toEqual({ phone: null });
    expect(profilePatch({ field: "dateOfBirth", value: "2000-01-01" })).toEqual({
      dateOfBirth: new Date("2000-01-01T00:00:00Z"),
    });
  });
  it("rejects mass assignment, mismatched districts and invalid profile values", () => {
    for (const [field, value] of [
      ["role", "ADMIN"],
      ["email", "e@example.org"],
      ["dailyStudyMinutes", 12],
      ["avatarUrl", "https://example.org/photo.jpg"],
      ["state", "Tamil Nadu"],
      ["dateOfBirth", "2100-01-01"],
      ["timezone", "Mars/Olympus"],
    ])
      expect(() => profilePatch({ field, value, city: "Ernakulam" })).toThrow();
    expect(profilePatch({ field: "city", state: "Kerala", value: "Ernakulam" })).toEqual({
      state: "Kerala",
      city: "Ernakulam",
    });
  });
  it("uses the existing password change flow including validation failures", async () => {
    vi.mocked(changeOwnPassword)
      .mockResolvedValueOnce("Enter matching passwords between 8 and 72 characters.")
      .mockResolvedValueOnce("Password changed. We sent a security notice to your email.");
    const data = { password: "abc-example", confirm: "abc-example" };
    await expect(changeMobilePassword(data)).rejects.toThrow("matching");
    await expect(changeMobilePassword(data)).resolves.toEqual({
      message: "Password changed. We sent a security notice to your email.",
    });
  });
});
describe("native notifications", () => {
  it("schedules ten minutes ahead in IST, bounded by exam date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T01:00Z"));
    vi.mocked(getPaperSchedule).mockResolvedValue([
      {
        startsAt: new Date("2026-12-19T03:30Z"),
        slot: 0,
        status: "SCHEDULED",
        hasPaper: false,
        available: false,
      },
    ]);
    const book = {
      dreams: [
        {
          date: "2026-12-20",
          target: { targetId: "sample", shortName: "Exam", level: "BEGINNER", dailyStartMinutes: 540 },
        },
      ],
    } as unknown as Book;
    const result = await reminders("1", book);
    expect(result.reminders.map((r) => new Date(r.at).toISOString())).toEqual([
      "2026-12-19T03:20:00.000Z",
      "2026-12-20T03:20:00.000Z",
    ]);
    book.dreams[0].waitingForResult = true;
    expect((await reminders("1", book)).reminders).toHaveLength(0);
  });
  it("only uses the Expo gateway, sets sound and handles invalid devices", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: { status: "ok" } }))
      .mockResolvedValueOnce(
        Response.json({ data: { status: "error", details: { error: "DeviceNotRegistered" } } }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(sendNativeAlert("expo:https://example.org", "n", 42)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
    const endpoint = "expo:ExponentPushToken[01234567891test]";
    await sendNativeAlert(endpoint, "paper-reminder-secret", 42);
    expect(fetchMock.mock.calls[0][0]).toBe("https://exp.host/--/api/v2/push/send");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      sound: "default",
      ttl: 42,
      channelId: "toprank-updates",
      data: { screen: "training" },
    });
    expect(fetchMock.mock.calls[0][1].body).not.toContain("secret");
    await expect(sendNativeAlert(endpoint, "n", 42)).rejects.toMatchObject({ statusCode: 410 });
  });
});
