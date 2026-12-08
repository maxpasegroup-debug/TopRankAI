import { expect, it, vi } from "vitest";
import { sendRegistrationCode } from "@/server/auth/registration-email";

vi.mock("@/server/db", () => ({
  prisma: { emailOtpChallenge: { create: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/server/auth/email-limits", () => ({ limitAccountEmail: vi.fn() }));
vi.mock("@/server/auth/recovery", () => ({
  readRecoveryConfig: () => ({ key: Buffer.alloc(32), from: "hello@example.test", apiKey: "test" }),
}));

it("delivers the same copyable verification code in the designed email and the text alternative", async () => {
  const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "sample" }));
  await sendRegistrationCode("learner@example.test", send);
  const message = JSON.parse(String(send.mock.calls[0][1]?.body));
  const code = message.text.match(/Verification code: (\d{6})/)?.[1];
  expect(code).toBeDefined();
  expect(message.html).toContain(`>${code}</p>`);
  expect(message.html).toContain("Valid for 10 minutes");
  expect(message.html).toContain("toprank-email.png");
});
