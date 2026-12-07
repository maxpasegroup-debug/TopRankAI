import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_POLICY_VERSION } from "@/shared/account-policy";
import { getCurrentUser, hashSessionToken, requireAuth } from "@/server/auth/session";
const mocks = vi.hoisted(() => ({ cookies: vi.fn(), findSession: vi.fn(), redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/server/db", () => ({ prisma: { session: { findFirst: mocks.findSession } } }));
const user = { id: "s1", email: "s@example.com", name: "Student", role: "STUDENT", status: "ACTIVE" };
const receipt = { ageBand: "18_PLUS", termsVersion: ACCOUNT_POLICY_VERSION, privacyVersion: ACCOUNT_POLICY_VERSION, revokedAt: null };
beforeEach(() => { vi.resetAllMocks(); mocks.cookies.mockResolvedValue({ get: () => ({ value: "a".repeat(43) }) }); mocks.findSession.mockResolvedValue({ user: { ...user, accountConsent: receipt } }); mocks.redirect.mockImplementation((url: string) => { throw new Error("redirect:" + url); }); });
afterEach(() => vi.unstubAllEnvs());
describe("fresh legal consent session enforcement (mocked DB)", () => {
  it("queries only active unexpired hashed sessions", async () => { expect(await getCurrentUser()).toMatchObject({ id: user.id, requiresLegalConsent: false }); expect(mocks.findSession).toHaveBeenCalledWith(expect.objectContaining({ where: { tokenHash: hashSessionToken("a".repeat(43)), revokedAt: null, expiresAt: { gt: expect.any(Date) }, user: { status: "ACTIVE" } } })); });
  it("rejects missing cookies without database access", async () => { mocks.cookies.mockResolvedValue({ get: () => undefined }); expect(await getCurrentUser()).toBeNull(); expect(mocks.findSession).not.toHaveBeenCalled(); });
  it("rejects expired/revoked sessions", async () => { mocks.findSession.mockResolvedValue(null); expect(await getCurrentUser()).toBeNull(); });
  it("rechecks revocation on the next request", async () => { expect(await getCurrentUser()).not.toBeNull(); mocks.findSession.mockResolvedValue({ user: { ...user, accountConsent: { ...receipt, revokedAt: new Date() } } }); expect(await getCurrentUser()).toBeNull(); expect(mocks.findSession).toHaveBeenCalledTimes(2); });
  it("legacy students can access only consent renewal until accepted", async () => { mocks.findSession.mockResolvedValue({ user: { ...user, accountConsent: null } }); expect(await getCurrentUser()).toBeNull(); expect(await getCurrentUser(true)).toMatchObject({ requiresLegalConsent: true }); await expect(requireAuth()).rejects.toThrow("redirect:/account/consent"); });
  it("preserves staff provisioning/session behavior", async () => { mocks.findSession.mockResolvedValue({ user: { ...user, role: "PLATFORM_ADMIN" } }); expect(await getCurrentUser()).toMatchObject({ role: "PLATFORM_ADMIN", requiresLegalConsent: false }); });
  it("requires parents to accept their own current adult account policies", async () => {
    mocks.findSession.mockResolvedValue({ user: { ...user, role: "PARENT", accountConsent: receipt } });
    expect(await getCurrentUser()).toMatchObject({ role: "PARENT", requiresLegalConsent: false });
    mocks.findSession.mockResolvedValue({ user: { ...user, role: "PARENT", accountConsent: null } }); expect(await getCurrentUser()).toBeNull();
    expect(await getCurrentUser(true)).toMatchObject({ role: "PARENT", requiresLegalConsent: true });
  });
  it("cannot use a minor guardian receipt to obtain parent workspace access", async () => {
    mocks.findSession.mockResolvedValue({ user: { ...user, role: "PARENT", accountConsent: { ...receipt, ageBand: "UNDER_13" } } });
    expect(await getCurrentUser()).toBeNull();
  });
});
