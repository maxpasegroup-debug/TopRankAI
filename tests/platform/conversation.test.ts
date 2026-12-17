import { describe, it, expect, vi } from "vitest";
import { conversationPage } from "@/server/platform/feedback-history";
import { eventId, mergeConversation } from "@/shared/learner-feedback";

const db = vi.hoisted(() => ({ findFirst: vi.fn(), findMany: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: { helpRequest: db } }));
const createdAt = new Date("2026-12-10T00:00Z");
const respondedAt = new Date("2026-12-13T00:00Z");
const request = { id: "first", category:"EVA_SUPPORT", message: "How can I set my dream?", createdAt,
  autoReply:"Open Dream Book", subject:"Support", images:[{id:"one"}], response:"Check your target date.", respondedAt };
const scope = { userId:"learner", category:"EVA_SUPPORT" } as const;

describe("Support conversation", () => {
  it("orders replies by send time, keeps the question and avoids repeat delivery on refresh", async () => {
    const later = { ...request, id: "second", createdAt: new Date("2026-12-11"), response: null };
    db.findMany.mockResolvedValueOnce([later,request]).mockResolvedValueOnce([request]);
    const page = await conversationPage(scope, 10);
    expect(page?.messages.map(eventId)).toEqual(["first", "second", "reply:first"]);
    const rows = mergeConversation(page!.messages,page!.messages);
    expect(rows).toHaveLength(3);
    expect(rows[2]).toMatchObject({ message: request.message, replyAt:respondedAt.toISOString(), response:request.response });
    const active = mergeConversation(rows, [], "2026-12-12T00:00:00.000Z");
    expect(active.map(eventId)).toEqual(["reply:first"]);
    expect(active[0]).toMatchObject({ message:"", images:[] });
  });
  it("returns a recent team reply with no expired preview or attachment", async () => {
    db.findMany.mockClear().mockResolvedValueOnce([]).mockResolvedValueOnce([request]);
    const cutoff = new Date("2026-12-12");
    const page = await conversationPage(scope, 30, undefined, cutoff);
    expect(db.findMany.mock.calls[0][0].where).toMatchObject({ ...scope, AND:[{ createdAt:{gte:cutoff} }] });
    expect(db.findMany.mock.calls[1][0].where).toMatchObject({ ...scope, AND:[{ respondedAt:{gte:cutoff} }] });
    expect(page?.messages).toHaveLength(1);
    expect(page?.messages[0]).toMatchObject({ message:"", images:[], autoReply:null, response:request.response });
  });
  it("paginates from a reply using the reply timestamp even when its original question is older", async () => {
    db.findFirst.mockResolvedValueOnce(request);
    db.findMany.mockClear().mockResolvedValueOnce([request]).mockResolvedValueOnce([]);
    const page = await conversationPage(scope, 1, "reply:first");
    expect(db.findFirst.mock.calls[0][0].where).toEqual({ ...scope, id:"first" });
    expect(db.findMany.mock.calls[0][0].where.AND).toEqual([{ createdAt: { lte:respondedAt } }]);
    expect(page?.messages.map(eventId)).toEqual(["first"]);
  });
});
