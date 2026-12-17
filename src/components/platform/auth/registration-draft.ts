import { z } from "zod";

const key = "toprank.registration.v1";
const lifetime = 24 * 60 * 60 * 1000;
const draft = z.object({
  touched: z.number(),
  step: z.string(), editing: z.boolean().optional(),
  name: z.string(), email: z.string(), phone: z.string(), phoneCountry: z.string().optional(),
  profile: z.object({
    dateOfBirth: z.string(), gender: z.string(), state: z.string(), district: z.string(),
    education: z.string(), preferredLanguage: z.string(), avatarUrl: z.string(),
  }),
  selected: z.array(z.object({
    examId: z.string(), partCode: z.string().optional(), partCodes: z.array(z.string()).optional(), targetDate: z.iso.date().optional(), targetYear: z.number(), dailyMinutes: z.number(),
    level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXTREME"]),
  })),
  accepted: z.boolean(),
  credentialId: z.string().nullable(),
  verification: z.object({ email: z.string(), challenge: z.string(), expiresAt: z.number() }).nullable(),
  resendAt: z.number(),
});
export type RegistrationDraft = z.infer<typeof draft>;

export function readRegistrationDraft() {
  try {
    const value = localStorage.getItem(key);
    if (!value) return null;
    const saved = draft.safeParse(JSON.parse(value));
    if (saved.success && Date.now() - saved.data.touched < lifetime) return saved.data;
    localStorage.removeItem(key);
  } catch { /* Storage may be disabled in private browsing. */ }
  return null;
}
export function writeRegistrationDraft(value: RegistrationDraft) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The form still works in memory. */ }
}
export function clearRegistrationDraft() {
  try { localStorage.removeItem(key); } catch { /* No persisted draft. */ }
}
