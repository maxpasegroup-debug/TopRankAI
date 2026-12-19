import { describe, expect, it, vi } from "vitest";
import { POST, GET } from "@/app/api/mobile/route";
import { studentToken } from "@/server/auth/session";
import { prisma } from "@/server/db";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "cookie" }) }) }));
vi.mock("@/server/auth/account-consent", () => ({ isConsentCurrent: () => true }));
vi.mock("@/server/db", () => ({
  prisma: {
    session: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn() },
    examAttempt: { findFirst: vi.fn() },
    questionFigure: { findUnique: vi.fn() },
  },
}));
vi.mock("@/server/auth/request-security", () => ({
  enforceAuthIdentityRateLimit: vi.fn(),
  enforceAuthRateLimit: vi.fn(),
  requireAuthOrigin: vi.fn(),
  AuthThrottleError: class extends Error {},
}));
vi.mock("@/server/auth/password", () => ({
  verifyPassword: async (password: string) => password === "right",
}));
vi.mock("@/app/api/brain/audio/[id]/route", () => ({ GET: vi.fn() }));
vi.mock("@/app/api/brain/demos/[asset]/route", () => ({ GET: vi.fn() }));
vi.mock("@/server/actions/exam-drawing", () => ({ uploadExamDrawing: vi.fn() }));
vi.mock("@/server/mobile/student", () => ({ handleStudent: async () => ({ ok: true }) }));
const call = (op: string, token = "", extra = {}) =>
  POST(
    new Request("https://toprankai.online/api/mobile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TopRank-Mobile": "1",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ op, ...extra }),
    }),
  );
describe("native student API", () => {
  it("rejects cookie-only requests to protected media", async () => {
    for (const query of ["track=1", "demo=roost.mp4", "figure=q1"]) {
      const res = await GET(new Request("https://toprankai.online/api/mobile?" + query));
      expect(res.status).toBe(401);
    }
  });
  it("only serves diagrams from an authenticated learner's attempted paper", async () => {
    const read = () => GET(new Request("https://toprankai.online/api/mobile?figure=q1",
      { headers: { Authorization: "Bearer " + "a".repeat(43) } }));
    vi.mocked(prisma.session.findFirst).mockResolvedValue({user: {id:"student", role:"STUDENT"}} as never);
    vi.mocked(prisma.examAttempt.findFirst).mockResolvedValueOnce(null);
    expect((await read()).status).toBe(404);
    expect(prisma.questionFigure.findUnique).not.toHaveBeenCalled();
    expect(prisma.examAttempt.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {userId:"student", dailyExam:{questionIds:{has:"q1"}}}
    }));
    vi.mocked(prisma.examAttempt.findFirst).mockResolvedValueOnce({id:"own"} as never);
    vi.mocked(prisma.questionFigure.findUnique).mockResolvedValueOnce({png:new Uint8Array([1,2,3])} as never);
    const result = await read();
    expect(result.headers.get("content-type")).toBe("image/png");
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(studentToken.getStore()).toBeUndefined();
    vi.mocked(prisma.session.findFirst).mockReset();
  });
  it("never falls back to a website cookie", async () => {
    for (const token of ["", "bad"]) expect((await call("home", token)).status).toBe(401);
  });
  it("does not issue tokens to staff or to incorrect credentials", async () => {
    for (const [role, password] of [
      ["PLATFORM_ADMIN", "right"],
      ["STUDENT", "wrong"],
      ["STUDENT", "right"],
    ]) {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: "1",
        role,
        status: "ACTIVE",
      } as never);
      const res = await call("login", "", { email: "test@example.org", password });
      expect(res.headers.get("cache-control")).toContain("no-store");
      if (role === "STUDENT" && password === "right")
        expect((await res.json()).token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      else expect(res.status).toBe(401);
    }
    expect(prisma.session.create).toHaveBeenCalledTimes(1);
  });
  it("rechecks roles on every call and clears the token context", async () => {
    for (const role of ["PLATFORM_ADMIN", "STUDENT", "CANDIDATE", "PARENT"]) {
      vi.mocked(prisma.session.findFirst).mockResolvedValueOnce({ user: { role } } as never);
      const res = await call("home", "x".repeat(43));
      expect(res.status).toBe(["STUDENT", "CANDIDATE"].includes(role) ? 200 : 401);
      expect(studentToken.getStore()).toBeUndefined();
    }
  });
});
