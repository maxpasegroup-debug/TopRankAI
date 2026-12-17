import { questions } from "@/shared/home-questions";
import { brainGames } from "@/shared/brain-games";
import { studentPages, studentTools } from "@/shared/student-navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supportAnswer, supportCorrection, supportFacts, supportHandoff, teamFollowUp } from "@/shared/eva-support";
import { paidSupportAnswer, saveSupportReply } from "@/server/platform/eva-support";

const mock = vi.hoisted(() => ({
  generate: vi.fn(), history: vi.fn(), account: vi.fn(), reward: vi.fn(),
  charge: vi.fn(), current: vi.fn(), update: vi.fn(),
}));
vi.mock("@/server/ai/providers", () => ({ generateStructured: mock.generate }));
vi.mock("@/server/db", () => ({ prisma: {
  subscription: { findUnique: mock.account }, helpRequest: { findMany: mock.history },
  $transaction: (run: (tx: object) => unknown) => run({
    helpRequest: { findUniqueOrThrow: mock.current, update: mock.update },
  }),
} }));
vi.mock("@/server/platform/studio-rewards", () => ({ rewardsWallet: mock.reward }));
vi.mock("@/server/platform/training-wallet", async (original) => ({
  ...await original<typeof import("@/server/platform/training-wallet")>(),
  lockAccount: vi.fn(), chargeActivity: mock.charge,
}));

describe("EVA Support quick replies", () => {
  it.each(["heyy", "Heeeyyy EVA!!! 👋", "hi", "hiiiii", "hlo", "HELLO there", "Good morning, EVA 😊"])("greets %s", text => {
    expect(supportAnswer(text)).toContain("Hello");
  });

  it.each([
    ["heyy, where is my walet?", supportFacts.credits],
    ["OMG, how do credtis work?", supportFacts.credits],
    ["wher r my assesments", supportFacts.assessment],
    ["how can i presonalize EVA?", supportFacts.personalize],
    ["can I review wrong answers?", supportFacts.results],
    ["game bundle", supportFacts.games],
    ["hey bro how does eva work?", supportFacts.study],
    ["wats ur name", supportFacts.study],
    ["when will my paper be ready?", supportFacts.waiting],
    ["how much is 200 credits", supportFacts.topup],
    ["how many papers can I do?", supportFacts.workload],
    ["can i switch from monthly to annual?", supportFacts.renewal],
    ["NEET", supportFacts.coverage],
    ["where is LIC AAO?", supportFacts.coverage],
    ["how much time to prepare my exam", supportFacts.waiting],
    ["can I do multiple exams?", supportFacts.multiple],
    ["do topup credits expire?", supportFacts.expiry],
    ["how do I register?", supportFacts.signup],
    ["how are marks calculated?", supportFacts.scoring],
    ["can i use toprankai in mobile", supportFacts.mobile],
    ["Can I use TopRank AI on my moblie?", supportFacts.mobile],
    ["can i use it on my phn", supportFacts.mobile],
    ["is TopRank available for android?", supportFacts.mobile],
    ["does TopRank AI work on iPhone?", supportFacts.mobile],
    ["can i use toprankai on laptop", supportFacts.desktop],
    ["can i change my mobile number", supportFacts.profile],
    ["how to install toprankai on android", supportFacts.install],
    ["does toprankai offer swimming lessons", supportHandoff],
    ["how can i set my dream", supportFacts.dream],
    ["hw cn i set my dreem?", supportFacts.dream],
    ["what is toprankai all about", supportFacts.about],
    ["wtf is top rank ai", supportFacts.about],
    ["What's TopRank AI about?", supportFacts.about],
    ["how do I switch dreams?", supportFacts.switchDream],
    ["remove my dream", supportFacts.removeDream],
    ["change exam date on dream book", supportFacts.schedule],
    ["what's my weekly report", supportFacts.weekly],
    ["how to clear my notificatons", supportFacts.inbox],
    ["where r my referral credits", supportFacts.referrals],
    ["how do i cancel pro", supportFacts.renewal],
    ["cost of a daily paper", supportFacts.paperCost],
    ["custom test", supportFacts.custom],
    ["how to view saved notes", supportFacts.notes],
    ["how many credits to retry?", supportFacts.games],
    ["brain audio", supportFacts.audio],
    ["i didn’t get my credits", supportHandoff],
    ["this invoice looks odd", supportHandoff],
    ["Can I talk to a human?", teamFollowUp],
    ["hi, is this a shipment enquiry?", supportHandoff],
  ])("routes %s", (text, answer) => expect(supportAnswer(text)).toBe(answer));

  it.each(["wtf", "bro wtf", "what r u saying", "wht r u sayng", "that's not corect", "your answer about credits is wrong", "wdym?", "that didn’t help"])("prioritises corrections for %s", text => {
    expect(supportAnswer(text)).toBe(supportCorrection);
    expect(supportAnswer(text)).toMatch(/^Sorry/);
    expect(supportAnswer(text).endsWith(teamFollowUp)).toBe(true);
  });

  it.each(questions)("answers the published FAQ $q", ({ q, a }) => {
    expect(supportAnswer(q)).toBe(a);
  });
  it("includes the actual prices in the answers", () => {
    expect(supportAnswer("custom tests")).toContain("10 credits");
    expect(Object.values(supportFacts).join(" ")).not.toContain("${");
  });
  it.each([...studentPages, ...studentTools])("covers menu item $label", ({ label }) => {
    expect(supportAnswer("where is " + label)).not.toContain(teamFollowUp);
  });
  it.each(brainGames)("explains $title using the game’s own instructions", ({ title, instructions }) => {
    expect(supportAnswer("how do i play " + title)).toContain(instructions);
  });

  it("handles short reactions without a generic handoff", () => {
    expect(supportAnswer("omggg")).toContain("What happened");
    expect(supportAnswer("thx")).toContain("welcome");
    expect(supportAnswer("how r u?")).toContain("ready");
  });
});

describe("paid support replies", () => {
  const input = { userId: "student", plan: "PRO_MONTHLY", message: "heyy", requestId: "latest", createdAt: new Date(), attached: false };
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("EVA_INCLUDED_CHAT", "false");
    mock.account.mockResolvedValue({ plan: input.plan, status: "ACTIVE", endsAt: new Date(Date.now() + 60_000), features: { monthlyCredits: 2 } });
    mock.reward.mockResolvedValue({ available: 0 });
    mock.history.mockResolvedValue([{ message: "What is an assessment?", autoReply: "Open Dream Book.", response: null }]);
  });

  it.each(["PRO_MONTHLY", "STANDARD_MONTHLY"])("writes an original response even for known topics on %s", async plan => {
    mock.generate.mockResolvedValue({ ok: true, data: { action: "answer", reply: "Hi! Still looking for the quiz?" } });
    expect(await paidSupportAnswer({ ...input, plan })).toEqual({ reply: "Hi! Still looking for the quiz?", cost: 1 });
    expect(mock.history).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: "student", category: "EVA_SUPPORT", id: { not: "latest" } }),
      take: 3,
    }));
    expect(mock.generate.mock.calls[0][0].prompt).toContain("Open Dream Book.");
  });

  it("tries the second provider and flags unsupported requests", async () => {
    mock.generate.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, data: { action: "team", reply: "" } });
    expect(await paidSupportAnswer(input)).toEqual({ reply: supportHandoff, cost: 0 });
    expect(mock.generate.mock.calls.map(([request]) => request.role)).toEqual(["author", "review"]);
  });

  it("makes a provider outage explicit", async () => {
    mock.generate.mockResolvedValue({ ok: false });
    expect(await paidSupportAnswer(input)).toEqual({ reply: expect.stringContaining("couldn’t connect"), cost: 0 });
  });

  it("forwards questions without a paid generation when out of credits", async () => {
    mock.account.mockResolvedValue({ plan: input.plan, status: "ACTIVE", endsAt: new Date(Date.now() + 60_000), features: {} });
    expect(await paidSupportAnswer(input)).toEqual({ cost: 0, reply: expect.stringContaining(teamFollowUp) });
    expect(mock.generate).not.toHaveBeenCalled();
  });

  afterEach(() => vi.unstubAllEnvs());
  const row = { ...input, id: "latest", images: [], response: null, autoReply: null };
  it.each(["PRO_MONTHLY", "STANDARD_MONTHLY"])("includes chat at zero wallet balance on %s", async plan => {
    vi.stubEnv("EVA_INCLUDED_CHAT","chat-only");
    mock.account.mockResolvedValue({plan,status:"ACTIVE",endsAt:new Date(Date.now()+60_000),features:{}});
    mock.generate.mockResolvedValue({ok:true,data:{action:"answer",reply:"Hello!"}});
    expect(await paidSupportAnswer({...input,plan})).toEqual({cost:0,reply:"Hello!"});
    expect(mock.generate).toHaveBeenCalledTimes(1);
    mock.current.mockResolvedValue(row);
    mock.update.mockResolvedValue({...row,autoReply:"Hello!"});
    expect(await saveSupportReply(input.userId,row.id,{reply:"Hello!",cost:1})).toMatchObject({creditsSpent:0});
    expect(mock.charge).not.toHaveBeenCalled();
  });
  it("uses local help without a second provider charge or a wallet debit when the allowance is exhausted", async ()=>{
    vi.stubEnv("EVA_INCLUDED_CHAT","chat-only");
    mock.generate.mockResolvedValue({ok:false});
    expect(await paidSupportAnswer(input)).toEqual({reply:supportAnswer(input.message),cost:0});
    expect(mock.generate).toHaveBeenCalledTimes(1);
    expect(mock.charge).not.toHaveBeenCalled();
  });
  it("saves and charges only once even if a reply is delivered twice", async () => {
    const answer = { reply: "Hello there!", cost: 1 };
    const saved = { ...row, autoReply: answer.reply };
    mock.current.mockResolvedValueOnce(row).mockResolvedValue(saved);
    mock.charge.mockResolvedValue({ monthly: 1 });
    mock.update.mockResolvedValue(saved);
    expect(await saveSupportReply(input.userId, row.id, answer)).toMatchObject({ creditsSpent: 1, autoReply: answer.reply });
    await saveSupportReply(input.userId, row.id, answer);
    expect(mock.charge).toHaveBeenCalledExactlyOnceWith(expect.anything(), "student", "support/latest", 1);
    expect(mock.update).toHaveBeenCalledTimes(1);
  });

  it("does not charge for a team response or an outage", async () => {
    mock.current.mockResolvedValueOnce({ ...row, response: "All fixed." }).mockResolvedValue(row);
    mock.update.mockResolvedValue({ ...row, autoReply: supportHandoff });
    await saveSupportReply(input.userId, row.id, { reply: "Late AI answer", cost: 1 });
    await saveSupportReply(input.userId, row.id, { reply: supportHandoff, cost: 0 });
    expect(mock.charge).not.toHaveBeenCalled();
  });

  it("honours direct objections without repeating the disputed answer", async () => {
    expect(await paidSupportAnswer({ ...input, message: "that's not correct" })).toEqual({ reply: supportCorrection, cost: 0 });
    expect(mock.generate).not.toHaveBeenCalled();
  });
});
