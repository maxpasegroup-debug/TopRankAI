"use server";

import { createHash } from "node:crypto";
import { monthsAfter } from "@/shared/studio-policy";
import { trainingPlans } from "@/shared/training-wallet";
import { z } from "zod";
import { checkRegistrationCode, consumeRegistrationCode, sendRegistrationCode } from "@/server/auth/registration-email";
import { requiresVerifiedSignup } from "@/server/auth/recovery";
import { limitAccountEmail } from "@/server/auth/email-limits";
import { ApiError } from "@/server/api/errors";
import { AuthThrottleError } from "@/server/auth/request-security";
import { enforceAuthIdentityRateLimit, enforceAuthRateLimit } from "@/server/auth/request-security";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, hashSessionToken, requireAuth, revokeSession, sessionCookieOptions, SESSION_COOKIE } from "@/server/auth/session";
import { ACCOUNT_POLICY_VERSION, latestEligibleBirthDate } from "@/shared/account-policy";
import { ageFromDate } from "@/server/platform/utils";
import { validPaperCodes } from "@/shared/paper-choices";
import { readExamPattern } from "@/server/platform/patterns";
import { registrationPasswordSchema, registrationSchema, resumedRegistrationSchema } from "@/server/platform/validation";
import { DRAFT_PASSWORD_COOKIE, registrationPassword, rememberRegistrationPassword } from "@/server/auth/registration-password";

export type AuthActionResult = { ok: true; redirectTo: string } | { ok: false; message: string; field?: string };
export type AdminPasswordResult = { ok: true; message: string } | { ok: false; message: string };

export async function requestRegistrationCode(rawEmail: unknown): Promise<{ok: true; challenge: string} | {ok: false; message: string}> {
  const email = z.string().trim().toLowerCase().pipe(z.email().max(254)).safeParse(rawEmail);
  if (!email.success) return {ok:false,message:"Enter a valid email address."};
  try {
    return {ok:true,challenge:await sendRegistrationCode(email.data)};
  } catch (error) {
    if (error instanceof AuthThrottleError) return {ok:false,message:"Too many code requests. Try again in " + Math.ceil(error.retryAfterSeconds / 60) + " minutes."};
    return {ok:false,message:"We could not send the verification email. Please try again later or contact hello@toprankai.online."};
  }
}

export async function saveRegistrationPassword(email: string, password: string) {
  const address = z.email().max(254).safeParse(email);
  const valid = registrationPasswordSchema.safeParse(password);
  if (!address.success || !valid.success) return { ok: false as const, message: "Use a valid email and a password between 8 and 72 bytes." };
  try {
    await limitAccountEmail("draft-password", address.data);
    const saved = await rememberRegistrationPassword(address.data, await hashPassword(valid.data));
    return { ok: true as const, saved };
  } catch (error) {
    return {ok: false as const, message: error instanceof AuthThrottleError ? "Too many attempts. Try again in a minute." : "Your password could not be saved. Please try again."};
  }
}

export async function forgetRegistrationPassword() {
  (await cookies()).delete(DRAFT_PASSWORD_COOKIE);
}

export async function registerCandidate(raw: unknown, verification?: unknown, credentialId?: string): Promise<AuthActionResult> {
  const parsed = credentialId ? resumedRegistrationSchema.safeParse(raw) : registrationSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? "Please check the registration details.", field: issue?.path.join(".") };
  }
  const input = parsed.data;
  if (!input.exams.length && !input.examGoals.length) return { ok: false, field: "exams", message: "Choose at least one exam or exam goal." };
  const saved = credentialId ? await registrationPassword() : null;
  if (credentialId && (!saved || saved.id !== credentialId || saved.email !== input.email)) {
    return { ok: false, field: "password", message: "Enter your password again to finish registration." };
  }
  const dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
  if (Number.isNaN(dateOfBirth.getTime())) return { ok: false, message: "Enter a valid date of birth." };
  const age = ageFromDate(dateOfBirth);
  if (age > 100) return { ok: false, message: "Enter a valid date of birth.", field: "dateOfBirth" };

  let verificationId: string | null = null;
  try {
    if (requiresVerifiedSignup()) {
      verificationId = await checkRegistrationCode(input.email, verification);
    } else {
      await limitAccountEmail("signup", input.email);
    }
  } catch (error) {
    if (error instanceof AuthThrottleError) return {ok:false,message:"Too many attempts. Please try again later."};
    return {ok:false,field:"verification",message:error instanceof ApiError && error.status === 400 ? error.message : "Email verification is unavailable or the code has expired. Request a new code."};
  }

  const [exams, existing] = await Promise.all([
    prisma.exam.findMany({
      where: { id: { in: input.exams.map((exam) => exam.examId) }, active: true, status: "PUBLISHED" },
      select: { id: true, code: true, name: true, configuration: { select: { sections: true } } },
    }),
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
  ]);
  if (exams.length !== input.exams.length) {
    return { ok: false, message: "One or more selected exams are no longer available. Refresh and choose again." };
  }
  const examById = new Map(exams.map((exam) => [exam.id, exam]));

  const partByExam = new Map<string, string[]>();
  for (const selection of input.exams) {
    const exam = examById.get(selection.examId);
    if (!exam) return { ok: false, message: "One or more selected exams are unavailable." };
    const pattern = readExamPattern(exam.configuration?.sections);
    const codes = validPaperCodes(exam.code, pattern?.parts ?? [], selection);
    if (!codes) return { ok: false, field: "exams", message: `Choose valid papers for ${exam.name}.` };
    partByExam.set(selection.examId, codes);
  }

  if (existing) return { ok: false, message: "An account with this email already exists. Try signing in instead.", field: "email" };

  const passwordHash = saved?.hash ?? await hashPassword((input as z.infer<typeof registrationSchema>).password);
  const dailyMinutes = input.exams.length ? Math.max(...input.exams.map(exam => exam.dailyMinutes)) : 45;
  const first = input.exams[0];
  const firstExam = first ? examById.get(first.examId) : undefined;

  const inviteCode=(await cookies()).get('toprank_invite')?.value;
  let session: Awaited<ReturnType<typeof createSession>>;
  try {
    session = await prisma.$transaction(async (tx) => {
      if (verificationId) await consumeRegistrationCode(tx, verificationId, input.email);
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          pinHash: null,
          emailVerifiedAt: verificationId ? new Date() : null,
          name: input.name,
          role: "CANDIDATE",
          status: "ACTIVE",
          dateOfBirth,
          gender: input.gender,
          state: input.state,
          city: input.city,
          education: input.education,
          currentEducationLevel: input.education,
          preferredLanguage: input.preferredLanguage === "English" ? "en" : input.preferredLanguage,
          avatarUrl: input.avatarUrl || null,
          phone: input.phone || null,
          dailyStudyMinutes: dailyMinutes,
          timezone: "Asia/Kolkata",
          onboardingCompletedAt: new Date(),
          lastActiveAt: new Date(),
        },
        select: { id: true },
      });
      const invitation=inviteCode?await tx.memberInvite.findUnique({where:{code:inviteCode}}):null;
      if (invitation && invitation.userId !== user.id) {
        await tx.inviteAttribution.create({data:{userId:user.id,code:invitation.code}});
        await tx.notification.createMany({data:[{
          userId:invitation.userId, type:"SYSTEM", title:"A friend joined TopRank",
          body:"Someone registered with your invitation. See your referral activity in Refer & Earn.",
          href:"/app/referrals",
        }]});
      }
      await tx.accountConsent.create({
        data: {
          userId: user.id,
          country: "IN",
          ageBand: input.dateOfBirth <= latestEligibleBirthDate(18) ? "18_PLUS" : "15_TO_17",
          termsVersion: ACCOUNT_POLICY_VERSION,
          privacyVersion: ACCOUNT_POLICY_VERSION,
        },
      });
      await tx.studentProfile.create({
        data: {
          userId: user.id,
          examGoalCodes: input.examGoals,
          targetExamId: first?.examId,
          targetYear: first?.targetYear,
          dailyStudyMins: dailyMinutes,
          onboardingCompletedAt: new Date(),
        },
      });
      if (input.guideChoices?.length) await tx.studyDream.createMany({
        data:input.guideChoices.filter(choice=>input.examGoals.includes(choice.code)).map(choice=>({userId:user.id,code:choice.code,aspiration:"",level:choice.level,targetDate:new Date(Date.UTC(choice.year,11,31))})),skipDuplicates:true,
      });
      if (input.exams.length) await tx.candidateExamTarget.createMany({
        data: input.exams.map((exam) => ({
          userId: user.id,
          examId: exam.examId,
          targetYear: exam.targetYear,
          preparationLevel: exam.level,
          dailyMinutes: exam.dailyMinutes,
          examPart: partByExam.get(exam.examId)?.[0] ?? null,
          examParts: partByExam.get(exam.examId) ?? [],
          active: true,
        })),
      });
      const startsAt = new Date();
      const grant = verificationId && await tx.signupProPass.deleteMany({ where: {
        emailDigest: createHash("sha256").update(input.email.trim().toLowerCase()).digest("hex"), expiresAt: { gt: startsAt },
      } });
      await tx.subscription.create({
        data: grant && grant.count === 1 ? {
          userId: user.id, plan: "PRO_MONTHLY", status: "ACTIVE", startsAt, endsAt: monthsAfter(startsAt, 1),
          features: { monthlyCredits: trainingPlans.PRO_MONTHLY.credits, extraCredits: 0, complimentary: true },
        } : { userId: user.id, plan: "FREE", status: "ACTIVE", startsAt, features: { dailyExams: true, learningCentre: true, analytics: true, aiTutor: "limited" } },
      });
      await tx.auditEvent.create({
        data: { actorId: user.id, action: "ACCOUNT_REGISTERED", entity: "User", entityId: user.id, detail: JSON.stringify({ exams: input.exams.map((exam) => exam.examId) }) },
      });
      await tx.notification.createMany({
        data: [
          { userId: user.id, type: "TARGET", title: "Your preparation plan is ready", body: firstExam ? `${input.exams.length} exam${input.exams.length === 1 ? "" : "s"} added. Your first daily exam will be prepared for ${firstExam?.name ?? "your target exam"}.` : "Your saved exam goals are available in My exams.", href: "/app/exams" },
          { userId: user.id, type: "SYSTEM", title: "Welcome to TopRank", body: firstExam ? "Start with today's daily exam, then review every explanation. Your readiness score grows from real activity only." : "Open My exams to explore your guides and update your goals.", href: "/app" },
        ],
      });
      return createSession(user.id, tx);
    }, { timeout: 20_000 });
  } catch (error) {
    return { ok: false, message: "We could not create the account. The email or phone number may already be in use." };
  }

  const store = await cookies();
  if(inviteCode) store.delete('toprank_invite');
  if (saved) store.delete(DRAFT_PASSWORD_COOKIE);
  store.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return { ok: true, redirectTo: "/app?plans=welcome" };
}

async function passwordAttempt(email: string) {
  if (!email || email.length > 254) return "Enter a valid email address.";
  try {
    await enforceAuthRateLimit("login");
    await enforceAuthIdentityRateLimit("login", new Request("https://localhost/login", { headers: await headers() }), email);
    return null;
  } catch (error) {
    return error instanceof AuthThrottleError ? "Too many sign-in attempts. Please try again later." : "Sign-in is temporarily unavailable. Please try again.";
  }
}

export async function loginUser(raw: { email: string; password: string }): Promise<AuthActionResult> {
  const email = String(raw.email ?? "").trim().toLowerCase();
  const password = String(raw.password ?? "");
  if (!email || !password) return { ok: false, message: "Enter your email and password." };
  const failure = await passwordAttempt(email);
  if (failure) return { ok: false, message: failure };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== "ACTIVE" || user.pinHash) return { ok: false, message: "Invalid email or password." };
  if (user.role === "PLATFORM_ADMIN") return { ok: false, message: "Invalid email or password." };
  if (!(await verifyPassword(password, user.passwordHash))) return { ok: false, message: "Invalid email or password." };

  const [session] = await Promise.all([
    createSession(user.id),
    prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }),
  ]);
  const store = await cookies();
  store.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return { ok: true, redirectTo: "/app" };
}

export async function logoutUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(token);
  // Delete the cookie and also expire it so a stale browser copy cannot be sent.
  store.delete(SESSION_COOKIE);
  store.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  // Public pages are cached as server components; clear the layout cache so the
  // header immediately renders as signed-out after an administrator signs out.
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function loginAdmin(raw: { email: string; password: string }): Promise<AuthActionResult> {
  const email = String(raw.email ?? "").trim().toLowerCase();
  const password = String(raw.password ?? "");
  if (!email || !password) return { ok: false, message: "Enter your administrator email and password." };

  const failure = await passwordAttempt(email);
  if (failure) return { ok: false, message: failure };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "PLATFORM_ADMIN" || user.status !== "ACTIVE" || user.pinHash) {
    return { ok: false, message: "Invalid administrator credentials." };
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, message: "Invalid administrator credentials." };
  }

  const session = await createSession(user.id);
  const store = await cookies();
  store.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });
  return { ok: true, redirectTo: "/admin" };
}

export async function resetAdminPassword(raw: {
  email: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AdminPasswordResult> {
  const email = String(raw.email ?? "").trim().toLowerCase();
  const currentPassword = String(raw.currentPassword ?? "");
  const newPassword = String(raw.newPassword ?? "");
  const confirmPassword = String(raw.confirmPassword ?? "");

  if (!email || !currentPassword) return { ok: false, message: "Enter your administrator email and current password." };
  if (newPassword.length < 8) return { ok: false, message: "Use at least 8 characters for the new password." };
  if (newPassword.length > 72) return { ok: false, message: "The new password is too long." };
  if (newPassword !== confirmPassword) return { ok: false, message: "The new passwords do not match." };
  if (newPassword === currentPassword) return { ok: false, message: "Choose a password different from the current one." };

  const failure = await passwordAttempt(email);
  if (failure) return { ok: false, message: failure };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "PLATFORM_ADMIN" || user.status !== "ACTIVE") {
    return { ok: false, message: "Administrator account not found." };
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, message: "The current password is incorrect." };
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return { ok: true, message: "Administrator password updated. Sign in with the new password." };
}

export async function changeCandidatePassword(raw: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AdminPasswordResult> {
  const user = await requireAuth();
  const newPassword = String(raw.newPassword ?? "");
  const confirmPassword = String(raw.confirmPassword ?? "");

  const failure = await passwordAttempt(user.email);
  if (failure) return {ok:false,message:failure};
  if (!raw.currentPassword) return {ok:false,message:"Enter your current password."};
  if (Buffer.byteLength(newPassword,"utf8") > 72) return {ok:false,message:"The new password is too long."};
  if (newPassword.length < 8) return { ok: false, message: "Use at least 8 characters for the new password." };
  if (newPassword.length > 72) return { ok: false, message: "The new password is too long." };
  if (newPassword !== confirmPassword) return { ok: false, message: "The new passwords do not match." };

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!account || !await verifyPassword(raw.currentPassword, account.passwordHash)) return {ok:false,message:"The current password is incorrect."};
  if (await verifyPassword(newPassword, account.passwordHash)) {
    return { ok: false, message: "The new password must be different from your current password." };
  }

  const passwordHash = await hashPassword(newPassword);
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const changed = await prisma.$transaction(async tx => {
    const updated = await tx.user.updateMany({where:{id:user.id,passwordHash:account.passwordHash,status:"ACTIVE"},data:{passwordHash}});
    if (!updated.count) return false;
    await tx.session.updateMany({where:{userId:user.id,revokedAt:null,...(token ? {tokenHash:{not:hashSessionToken(token)}} : {})},data:{revokedAt:new Date()}});
    await tx.passwordReset.updateMany({where:{userId:user.id,consumedAt:null},data:{consumedAt:new Date(),deliveryPayload:null}});

    await tx.auditEvent.create({
      data: {
        actorId: user.id,
        action: "PASSWORD_CHANGED",
        entity: "User",
        entityId: user.id,
        detail: JSON.stringify({ source: "candidate_profile" }),
      },
    });
    return true;
  });
  if (!changed) return {ok:false,message:"Your credentials changed. Please sign in again."};
  return { ok: true, message: "Password changed. Use the new password the next time you sign in." };
}
