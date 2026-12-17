import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as readImage } from "@/app/api/student/feedback/images/[id]/route";
import { feedbackHistory } from "@/server/platform/feedback-history";

const mock = vi.hoisted(() => ({
  user: vi.fn(), image: vi.fn(), anchor: vi.fn(), messages: vi.fn(), serve: vi.fn(),
}));
vi.mock("@/server/auth/session", () => ({ getCurrentUser: mock.user }));
vi.mock("@/server/db", () => ({ prisma: {
  feedbackImage: { findFirst: mock.image },
  helpRequest: { findFirst: mock.anchor, findMany: mock.messages },
} }));
vi.mock("@/server/storage/r2", () => ({ serveMedia: mock.serve }));

const request = new Request("https://example.test/api/student/feedback/images/image");
const params = { params: Promise.resolve({ id: "image" }) };

beforeEach(() => { vi.resetAllMocks(); mock.user.mockResolvedValue({ role: "STUDENT", id: "learner" }); });

describe("student feedback access", () => {
  it("checks attachment ownership before accessing storage", async () => {
    mock.image.mockResolvedValue(null);
    const response = await readImage(request, params);
    expect(mock.image.mock.calls[0][0].where).toMatchObject({ id: "image", request: { userId: "learner" } });
    expect(response.status).toBe(404);
    expect(mock.serve).not.toHaveBeenCalled();
  });
  it("serves a student's own attachment from the private feedback folder", async () => {
    mock.image.mockResolvedValue({ objectKey: "feedback/example.webp" });
    mock.serve.mockResolvedValue(new Response("example"));
    expect((await readImage(request, params)).status).toBe(200);
    expect(mock.serve).toHaveBeenCalledWith("feedback/example.webp", "feedback", request);
  });
  it("requires a signed-in student", async () => {
    mock.user.mockResolvedValue(null);
    expect((await readImage(request, params)).status).toBe(401);
    mock.user.mockResolvedValue({ role: "PARENT", id: "parent" });
    expect((await readImage(request, params)).status).toBe(403);
    expect(mock.image).not.toHaveBeenCalled();
  });
  it("limits pagination to the learner who owns the cursor", async () => {
    mock.anchor.mockResolvedValue(null);
    expect(await feedbackHistory("learner", "other-message")).toEqual({ messages: [], hasOlder: false });
    expect(mock.anchor.mock.calls[0][0].where).toMatchObject({ id: "other-message", userId: "learner", OR:[{category:null},{category:{not:"EVA_SUPPORT"}}] });
    expect(mock.messages).not.toHaveBeenCalled();
  });
  it("returns a chronological page with only attachment IDs and existing team replies", async () => {
    const createdAt = new Date("2026-10-01");
    const rows = Array.from({ length: 21 }, (_, i) => ({ id: String(21 - i), category: "FEEDBACK",
      subject: "Feedback", message: "Hello", response: "Thanks for sharing.", createdAt: new Date(+createdAt - i * 1000),
      images: [{ id: "image-id", digest: "private", objectKey: "private" }] }));
    mock.messages.mockResolvedValueOnce(rows).mockResolvedValueOnce([]);
    const page = await feedbackHistory("learner");
    expect(mock.messages.mock.calls[0][0].where).toMatchObject({ userId: "learner", OR:[{category:null},{category:{not:"EVA_SUPPORT"}}] });
    expect(page.hasOlder).toBe(true);
    expect(page.messages).toHaveLength(20);
    expect(page.messages[0]).toMatchObject({ id: "2", images: [{ id: "image-id" }], response: "Thanks for sharing." });
    expect(page.messages[0].images[0]).toEqual({ id: "image-id" });
    expect(page.messages.at(-1)?.id).toBe("21");
  });
});
