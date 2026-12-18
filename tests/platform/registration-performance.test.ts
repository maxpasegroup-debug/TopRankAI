import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readCookie: vi.fn(), limitSignup: vi.fn(), exams: vi.fn(), existing: vi.fn(), hash: vi.fn(), cookie: vi.fn(), session: vi.fn(),
  transaction: vi.fn(), verification:vi.fn(), consume:vi.fn(), credential:vi.fn(), deleteCookie:vi.fn(),
  tx: {
    user: { create: vi.fn() },
    accountConsent: { create: vi.fn() },
    studentProfile: { create: vi.fn() },
    candidateExamTarget: { createMany: vi.fn() },
    studyDream: {createMany:vi.fn()},
    memberInvite: { findUnique: vi.fn() }, inviteAttribution:{create:vi.fn()},
    signupProPass: { deleteMany: vi.fn() },
    subscription: { create: vi.fn() },
    auditEvent: { create: vi.fn() },
    notification: { createMany: vi.fn() },
    session: { create: vi.fn() },
  },
}));
vi.mock("@/server/auth/email-limits", () => ({limitAccountEmail:mocks.limitSignup}));
vi.mock("@/server/auth/registration-email", () => ({checkRegistrationCode:mocks.verification,consumeRegistrationCode:mocks.consume,sendRegistrationCode:vi.fn()}));
vi.mock("@/server/auth/registration-password", () => ({ registrationPassword: mocks.credential, DRAFT_PASSWORD_COOKIE: "toprank_registration" }));
vi.mock("@/server/db", () => ({ prisma: {
  exam: { findMany: mocks.exams }, user: { findUnique: mocks.existing }, $transaction: mocks.transaction,
} }));
vi.mock("@/server/auth/password", () => ({ hashPassword: mocks.hash, verifyPassword: vi.fn() }));
vi.mock("@/server/auth/session", () => ({
  createSession: mocks.session, revokeSession: vi.fn(), SESSION_COOKIE: "toprank_session",
  sessionCookieOptions: () => ({ httpOnly: true }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.readCookie, set: mocks.cookie, delete: mocks.deleteCookie }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { registerCandidate } from "@/server/actions/auth";

const input = {
  name: "Test candidate", email: "test@example.com", password: "test-password",
  dateOfBirth: "2000-01-01", gender: "PREFER_NOT_TO_SAY", state: "Kerala", city: "Ernakulam",
  education: "Class 12", preferredLanguage: "English", termsAccepted: true, privacyAccepted: true,
  exams: [{ examId: "exam", level: "INTERMEDIATE", targetDate:(new Date().getFullYear()+1)+"-12-25", targetYear: new Date().getFullYear() + 1, dailyMinutes: 45 }],
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.tx.signupProPass.deleteMany.mockResolvedValue({count:0});
  mocks.verification.mockResolvedValue("signup-challenge-id");
  mocks.exams.mockResolvedValue([{ id: "exam", name: "NEET", configuration: null }]);
  mocks.existing.mockResolvedValue(null);
  mocks.hash.mockResolvedValue("hashed-password");
  mocks.tx.user.create.mockResolvedValue({ id: "candidate" });
  mocks.session.mockResolvedValue({ token: "test-token", expiresAt: new Date() });
  mocks.transaction.mockImplementation((fn: (tx: typeof mocks.tx) => unknown) => fn(mocks.tx));
});

describe("registration transaction", () => {
  it("reuses a confirmed password for the matching draft and still requires final email proof", async () => {
    const { password, ...draft } = input;
    mocks.credential.mockResolvedValue({id:"draft-id",email:input.email,hash:"saved-hash"});
    const proof = {challenge:"test-challenge",code:"123456"};
    expect((await registerCandidate(draft, proof, "draft-id")).ok).toBe(true);
    expect(mocks.verification).toHaveBeenCalledWith(input.email, proof);
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.tx.user.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({passwordHash:"saved-hash"})}));
    expect(mocks.deleteCookie).toHaveBeenCalledWith("toprank_registration");
  });

  it.each([null, {id:"other",email:input.email}, {id:"draft-id",email:"other@example.test"}])("rejects an expired or mismatched saved password", async saved => {
    const { password, ...draft } = input;
    mocks.credential.mockResolvedValue(saved);
    expect(await registerCandidate(draft, undefined, "draft-id")).toMatchObject({ok:false,field:"password"});
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("saves the complete account, both notices and the session before setting its cookie", async () => {
    expect(await registerCandidate(input)).toEqual({ ok: true, redirectTo: "/app?plans=welcome" });
    expect(mocks.tx.candidateExamTarget.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ userId: "candidate", examId: "exam", preparationLevel: "INTERMEDIATE", dailyMinutes: 45 })],
    });
    expect(mocks.tx.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ type: "TARGET" }), expect.objectContaining({ type: "SYSTEM" })],
    });
    expect(mocks.session).toHaveBeenCalledWith("candidate", mocks.tx);
    expect(mocks.consume).toHaveBeenCalledWith(mocks.tx, "signup-challenge-id", input.email);
    expect(mocks.tx.user.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({emailVerifiedAt:expect.any(Date)})}));
    expect(mocks.tx.accountConsent.create).toHaveBeenCalledTimes(1);
    expect(mocks.tx.subscription.create).toHaveBeenCalledTimes(1);
    expect(mocks.tx.subscription.create).toHaveBeenCalledWith({data:expect.objectContaining({loginBonusAt:expect.any(Date),features:expect.objectContaining({extraCredits:10})})});
    expect(mocks.cookie).toHaveBeenCalledTimes(1);
  });

  it("attributes an invited signup and notifies the inviter only when registration completes", async () => {
    mocks.readCookie.mockImplementation(name => name === "toprank_invite" ? {value:"older-browser-cookie"} : undefined);
    mocks.tx.memberInvite.findUnique.mockResolvedValue({code:"abcdefghij0123456789",userId:"inviter"});
    expect((await registerCandidate({...input,invitationCode:"abcdefghij0123456789"})).ok).toBe(true);
    expect(mocks.tx.inviteAttribution.create).toHaveBeenCalledWith({data:{userId:"candidate",code:"abcdefghij0123456789"}});
    expect(mocks.tx.notification.createMany).toHaveBeenCalledWith({data:[expect.objectContaining({userId:"inviter",href:"/app/referrals"})]});
    expect(mocks.deleteCookie).toHaveBeenCalledWith("toprank_invite");
  });
  it("ignores a stale invite cookie on ordinary signup", async () => {
    mocks.readCookie.mockImplementation(name=>name==="toprank_invite" ? {value:"abcdefghij0123456789"} : undefined);
    expect((await registerCandidate(input)).ok).toBe(true);
    expect(mocks.tx.inviteAttribution.create).not.toHaveBeenCalled();
    expect(mocks.tx.notification.createMany).toHaveBeenCalledTimes(1);
  });
  it("requires a date for practice exams and guide-only goals",async()=>{
    expect((await registerCandidate({...input,exams:[{...input.exams[0],targetDate:undefined}]})).ok).toBe(false);
    expect((await registerCandidate({...input,exams:[],examGoals:["KERALA_PSC"]})).ok).toBe(false);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("grants a reserved verified signup one month of Pro with 500 credits", async () => {
    mocks.tx.signupProPass.deleteMany.mockResolvedValue({count:1});
    expect((await registerCandidate(input)).ok).toBe(true);
    expect(mocks.tx.signupProPass.deleteMany).toHaveBeenCalledWith({where:{emailDigest:expect.stringMatching(/^[0-9a-f]{64}$/),expiresAt:{gt:expect.any(Date)}}});
    expect(mocks.tx.subscription.create).toHaveBeenCalledWith({data:expect.objectContaining({plan:"PRO_MONTHLY",endsAt:expect.any(Date),features:{monthlyCredits:500,extraCredits:10,complimentary:true}})});
  });

  it("accepts a learner on their 15th birthday in India and rejects one still aged 14", async () => {
    vi.useFakeTimers();
    try {
      const year = new Date().getFullYear();
      vi.setSystemTime(new Date(`${year}-12-08T19:30:00Z`));
      const exam = { ...input.exams[0], targetYear: year + 1 };
      const signup = { ...input, exams: [exam] };
      expect(await registerCandidate({ ...signup, dateOfBirth: `${year - 15}-12-10` })).toMatchObject({ ok: false, field: "dateOfBirth" });
      expect(mocks.transaction).not.toHaveBeenCalled();
      expect(await registerCandidate({ ...signup, dateOfBirth: `${year - 15}-12-09` })).toMatchObject({ ok: true });
      expect(mocks.tx.accountConsent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ ageBand: "15_TO_17" }),
      });
      expect(mocks.verification).toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });

  it("creates a guide-only account without creating a daily-paper target", async () => {
    mocks.exams.mockResolvedValue([]);
    expect((await registerCandidate({ ...input, exams: [], guideChoices:[{code:"KERALA_PSC",level:"BEGINNER",year:input.exams[0].targetYear,targetDate:input.exams[0].targetDate}], examGoals: ["KERALA_PSC"] })).ok).toBe(true);
    expect(mocks.tx.studentProfile.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      examGoalCodes: ["KERALA_PSC"], targetExamId: undefined,
    }) });
    expect(mocks.tx.candidateExamTarget.createMany).not.toHaveBeenCalled();
  });

  it("requires an explicit class before registering an AISSEE dream", async () => {
    mocks.exams.mockResolvedValue([]);
    const choice = {code:"AISSEE", level:"BEGINNER", year:input.exams[0].targetYear, targetDate:input.exams[0].targetDate};
    expect(await registerCandidate({ ...input, exams: [], guideChoices:[choice], examGoals:["AISSEE"] }))
      .toMatchObject({ok:false, field:"exams", message:"Select Class VI or Class IX."});
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("requires a listed goal or a preparation exam", async () => {
    for (const examGoals of [[], ["UNKNOWN_EXAM"]]) {
      expect((await registerCandidate({ ...input, exams: [], examGoals })).ok).toBe(false);
    }
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("opens a password-mode workspace with an unverified email", async () => {
    vi.stubEnv("AUTH_REGISTRATION_MODE", "password");
    try {
      expect(await registerCandidate(input)).toEqual({ok:true,redirectTo:"/app?plans=welcome"});
      expect(mocks.limitSignup).toHaveBeenCalledWith("signup", input.email);
      expect(mocks.consume).not.toHaveBeenCalled();
      expect(mocks.tx.signupProPass.deleteMany).not.toHaveBeenCalled();
      expect(mocks.tx.user.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({emailVerifiedAt:null})}));
    } finally { vi.unstubAllEnvs(); }
  });

  it("requires email verification before creating an account", async () => {
    mocks.verification.mockRejectedValue(new Error("Missing verification"));
    expect(await registerCandidate(input)).toMatchObject({ok:false,field:"verification"});
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.cookie).not.toHaveBeenCalled();
  });

  it("does not set a session cookie when transactional notifications fail", async () => {
    mocks.tx.notification.createMany.mockRejectedValue(new Error("write failed"));
    expect((await registerCandidate(input)).ok).toBe(false);
    expect(mocks.session).not.toHaveBeenCalled();
    expect(mocks.cookie).not.toHaveBeenCalled();
  });

  it("rejects duplicate accounts before hashing or writing", async () => {
    mocks.existing.mockResolvedValue({ id: "existing" });
    expect(await registerCandidate(input)).toMatchObject({ ok: false, field: "email" });
    expect(mocks.hash).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("revalidates exam availability against the database", async () => {
    mocks.verification.mockResolvedValue("signup-challenge-id");
  mocks.exams.mockResolvedValue([]);
    expect((await registerCandidate(input)).ok).toBe(false);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
