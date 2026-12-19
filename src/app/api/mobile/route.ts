import { z } from "zod";
import { prisma } from "@/server/db";
import { createSession, getCurrentUser, revokeSession, studentToken } from "@/server/auth/session";
import {
  enforceAuthIdentityRateLimit,
  enforceAuthRateLimit,
  requireAuthOrigin,
  AuthThrottleError,
} from "@/server/auth/request-security";
import { readBoundedJson } from "@/server/api/json-body";
import { readForm } from "@/server/api/bounded-form";
import { uploadExamDrawing } from "@/server/actions/exam-drawing";
import { GET as demo } from "@/app/api/brain/demos/[asset]/route";
import { GET as examDrawing } from "@/app/api/exam-drawings/[id]/route";
import { GET as questionFigure } from "@/app/api/questions/[id]/figure/route";
import { loginSchema } from "@/server/auth/validation";
import { verifyPassword } from "@/server/auth/password";
import { publicMessage } from "@/server/platform/public-message";
import { BudgetError } from "@/server/ai/eva-spend";
import { GET as stream } from "@/app/api/brain/audio/[id]/route";
import { handleStudent } from "@/server/mobile/student";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

function respond(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Authorization" },
  });
}
const unauthorized = () => respond({ error: "Please sign in again." }, 401);
const bearer = (req: Request) =>
  /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get("authorization") ?? "")?.[1];

export async function GET(request: Request) {
  const token = bearer(request);
  if (!token) return unauthorized();
  const params = new URL(request.url).searchParams;
  const drawing = params.get("drawing");
  if (drawing) return studentToken.run(token, async () => {
    const image = await examDrawing(request, { params: Promise.resolve({ id: drawing }) });
    image.headers.set("Vary", "Authorization");
    return image;
  });
  const figure = params.get("figure");
  if (figure) return studentToken.run(token, async () => {
    const image = await questionFigure(request, { params: Promise.resolve({ id: figure }) });
    image.headers.set("Cache-Control", "private, no-store");
    image.headers.set("Vary", "Authorization");
    return image;
  });
  const asset = params.get("demo");
  if (asset) return studentToken.run(token, () => demo(request, { params: Promise.resolve({ asset }) }));
  const id = params.get("track");
  if (!id) return unauthorized();
  return studentToken.run(token, () => stream(request, { params: Promise.resolve({ id }) }));
}

export async function POST(request: Request) {
  try {
    // Native requests have no browser origin. Never use the browser's session cookie here.
    if (request.headers.get("x-toprank-mobile") !== "1") return unauthorized();
    if (request.headers.has("origin") || request.headers.has("referer")) requireAuthOrigin(request);
    const token = bearer(request);
    if (token && request.headers.get("content-type")?.startsWith("multipart/form-data;")) {
      return await studentToken.run(token, async () => {
        if (!(await getCurrentUser())) return unauthorized();
        const form = await readForm(request, 870000);
        const photo = form?.get("photo");
        if (!(photo instanceof File)) return respond({ error: "Choose a smaller JPEG image." }, 400);
        const id = z.string().min(1).max(160);
        const result = await uploadExamDrawing(
          id.parse(form?.get("attempt")),
          id.parse(form?.get("questionId")),
          photo,
        );
        return result.ok ? respond(result) : respond({ error: result.message }, 400);
      });
    }
    const body = z
      .record(z.string(), z.unknown())
      .parse(await readBoundedJson(request, token ? 512 * 1024 : 4096));
    if (body.op === "login") {
      await enforceAuthRateLimit("login");
      const { email, password } = loginSchema.parse(body);
      await enforceAuthIdentityRateLimit("login", request, email);
      const user = await prisma.user.findUnique({ where: { email } });
      if (
        !user ||
        !["CANDIDATE", "STUDENT"].includes(user.role) ||
        user.status !== "ACTIVE" ||
        user.pinHash ||
        !(await verifyPassword(password, user.passwordHash))
      )
        return respond({ error: "Check your student email and password." }, 401);
      const session = await createSession(user.id);
      return respond({ token: session.token });
    }
    if (!token) return unauthorized();
    return await studentToken.run(token, async () => {
      const user = await getCurrentUser(true);
      if (!user) return unauthorized();
      if (body.op === "logout") {
        await revokeSession(token);
        return respond({ ok: true });
      }
      if (user.requiresLegalConsent)
        return respond(
          { error: "Finish account consent on the website, then return here.", consent: true },
          403,
        );
      return respond(await handleStudent(user, body, request.signal));
    });
  } catch (error) {
    if (error instanceof AuthThrottleError)
      return respond({ error: "Too many attempts. Please try again later." }, 429);
    if (error instanceof z.ZodError)
      return respond({ error: "Please check your details and try again." }, 400);
    const message =
      error instanceof BudgetError
        ? error.message
        : publicMessage(error, "We couldn’t complete that request. Refresh and try again.");
    return respond({ error: message }, 400);
  }
}
