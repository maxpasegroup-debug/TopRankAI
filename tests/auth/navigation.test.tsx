import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "@/components/platform/SiteHeader";
import { AppShell } from "@/components/platform/app/AppShell";
import { studentPages, studentTools } from "@/shared/student-navigation";
import { GET as getViewer } from "@/app/api/auth/viewer/route";
import { redirectSignedInVisitor } from "@/components/platform/PublicShell";
import Workspace from "@/app/workspace/page";

const mocks = vi.hoisted(() => ({ currentUser: vi.fn(), requireAuth: vi.fn(), redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/app", useRouter: () => ({ push: vi.fn() }), redirect: mocks.redirect }));
vi.mock("@/server/auth/session", () => ({ getCurrentUser: mocks.currentUser, requireAuth: mocks.requireAuth }));
vi.mock("@/server/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/server/actions/auth", () => ({ logoutUser: vi.fn() }));
vi.mock("@/server/actions/platform", () => ({ setActiveExam: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
});

describe("public account navigation", () => {
  it("shows sign in and registration without leaking a workspace link when logged out", () => {
    const html = renderToStaticMarkup(createElement(SiteHeader));
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/register"');
    expect(html).not.toContain("My workspace");
    expect(html).not.toContain('href="/#questions"');
  });

  it("allows a visitor with no valid session to continue", async () => {
    mocks.currentUser.mockResolvedValue(null);
    await redirectSignedInVisitor();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it.each([
    ["CANDIDATE", false, "/app"], ["STUDENT", false, "/app"],
    ["PLATFORM_ADMIN", false, "/admin"], ["PARENT", false, "/account/consent"],
    ["CANDIDATE", true, "/account/consent"],
  ])("redirects %s with pending consent %s to %s", async (role, requiresLegalConsent, destination) => {
    mocks.currentUser.mockResolvedValue({ role, requiresLegalConsent });
    await expect(redirectSignedInVisitor()).rejects.toThrow("redirect:" + destination);
  });

  it("lets learners read the terms while completing account setup", async () => {
    mocks.currentUser.mockResolvedValue({ role: "CANDIDATE", requiresLegalConsent: true });
    await expect(redirectSignedInVisitor("/terms")).rejects.toThrow("redirect:/account/terms");
  });
});

describe("fresh navigation session endpoint", () => {
  it("returns null after expiry or logout without allowing response caching", async () => {
    mocks.currentUser.mockResolvedValue(null);
    const response = await getViewer(new Request("https://toprank.test/api/auth/viewer"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({ data: { viewer: null } });
  });

  it("exposes only the navigation fields of a valid session", async () => {
    mocks.currentUser.mockResolvedValue({ id: "private-id", email: "private@example.com", name: "Asha", role: "CANDIDATE", requiresLegalConsent: true });
    const response = await getViewer(new Request("https://toprank.test/api/auth/viewer"));
    const result = await response.json();
    expect(result.data.viewer).toEqual({ role: "CANDIDATE", requiresLegalConsent: true });
    expect(mocks.currentUser).toHaveBeenCalledWith(true);
  });

  it("does not misreport database failure as a successful logout", async () => {
    mocks.currentUser.mockRejectedValue(new Error("private connection details"));
    const response = await getViewer(new Request("https://toprank.test/api/auth/viewer"));
    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).not.toContain("private connection details");
  });
});

describe("workspace stays within preparation", () => {
  it("keeps the brand and every navigation link inside the workspace", () => {
    const html = renderToStaticMarkup(createElement(AppShell, {
      user: { name: "Asha Nair", email: "asha@example.com", avatarUrl: null },
      exams: [{ code: "nda", label: "NDA", level: "BEGINNER" }], activeCode: "nda", credits: 0, unread: 2,
      children: createElement("h1", null, "Today's preparation"),
    }));
    const hrefs = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    expect(hrefs.length).toBeGreaterThan(10);
    expect(hrefs.every(href => href === "/app" || href.startsWith("/app/"))).toBe(true);
    const tourTargets = [...html.matchAll(/data-tour-stop="([^"]+)"/g)].map(match => match[1]);
    expect(tourTargets).toEqual([...studentPages, ...studentTools].map(item => item.href));
    expect(html).toContain('aria-label="TopRank AI workspace"');
    expect(html).toContain("Sign out");
  });

  it.each(["CANDIDATE", "STUDENT"])("sends the legacy %s workspace address to the working dashboard", async role => {
    mocks.requireAuth.mockResolvedValue({ role });
    await expect(Workspace()).rejects.toThrow("redirect:/app");
  });

  it("keeps guardians and administrators on their own destination", async () => {
    mocks.requireAuth.mockResolvedValue({ role: "PARENT" });
    await expect(Workspace()).rejects.toThrow("redirect:/account/consent");
    mocks.requireAuth.mockResolvedValue({ role: "PLATFORM_ADMIN" });
    await expect(Workspace()).rejects.toThrow("redirect:/admin");
  });
});
