import { expect, it, vi } from "vitest";
import { sendRegistrationCode } from "@/server/auth/registration-email";
import { gmailCorrection } from "@/shared/verification-email";
import { limitAccountEmail } from "@/server/auth/email-limits";
import { prisma } from "@/server/db";

vi.mock("@/server/db", () => ({
  prisma: { emailOtpChallenge: { create: vi.fn(), update: vi.fn() } },
}));
vi.mock("@/server/auth/email-limits", () => ({ limitAccountEmail: vi.fn() }));
vi.mock("@/server/auth/recovery", () => ({
  readRecoveryConfig: () => ({ key: Buffer.alloc(32), from: "hello@example.test", apiKey: "test" }),
}));

it("requires confirmation of Gmail corrections before reserving or sending a code", async () => {
  const send = vi.fn<typeof fetch>();
  const address = "learner+exam@Gmail.comm";
  expect(gmailCorrection(address)).toBe("learner+exam@gmail.com");
  await expect(sendRegistrationCode(address, send)).rejects.toThrow("@gmail.com");
  expect(limitAccountEmail).not.toHaveBeenCalled();
  expect(prisma.emailOtpChallenge.create).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it.each(["learner@gmail.com", "learner@school.community", "learner@mygmail.com", "learner@gmail.com.au"])(
  "leaves %s unchanged", address => expect(gmailCorrection(address)).toBeNull()
);

it("delivers the same copyable verification code in the designed email and the text alternative", async () => {
  const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ id: "sample" }));
  await sendRegistrationCode("learner@example.test", send);
  const message = JSON.parse(String(send.mock.calls[0][1]?.body));
  expect(message.to).toEqual(["learner@example.test"]);
  const code = message.text.match(/Verification code: (\d{6})/)?.[1];
  expect(code).toBeDefined();
  expect(message.html).toContain(`>${code}</p>`);
  expect(message.html).toContain("Valid for 10 minutes");
  expect(message.html).toContain("toprank-email.png");
});
