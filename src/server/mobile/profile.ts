import { z } from "zod";
import { prisma } from "../db";
import { languageCodes } from "@/shared/india";
import { isDistrictOfState } from "@/shared/india-districts";
import { checkIn, interview, profileOf } from "@/shared/discovery";
import { updatePreferences } from "../actions/discovery";
import { changeOwnPassword } from "../actions/change-password";
import { GENERAL } from "../platform/learning-check";
import { StudyMessage } from "../platform/public-message";
import { profileUpdateSchema } from "../platform/validation";
import { formOf, formAction } from "./assessment";
import type { Book, Data } from "./student";

const select = {
  name: true,
  avatarUrl: true,
  dateOfBirth: true,
  gender: true,
  state: true,
  city: true,
  education: true,
  preferredLanguage: true,
  phone: true,
  dailyStudyMinutes: true,
  timezone: true,
  createdAt: true,
  accountConsent: { select: { acceptedAt: true } },
} as const;

// The mobile editor only saves the row the student opened. Do not copy stale
// profile values from the app over changes made on the website.
export function profilePatch(data: Data) {
  const schema = profileUpdateSchema.shape;
  const key = z
    .enum([
      "name",
      "phone",
      "gender",
      "dateOfBirth",
      "education",
      "preferredLanguage",
      "dailyStudyMinutes",
      "timezone",
      "avatarUrl",
      "state",
      "city",
    ])
    .parse(data.field);
  const result = schema[key].safeParse(data.value);
  if (!result.success || result.data === undefined) {
    if (key === "phone")
      throw new StudyMessage("Use 7–16 characters including the country code, spaces or dashes.");
    if (key === "dateOfBirth")
      throw new StudyMessage("Choose a valid birth date. Accounts are for ages 15 and up.");
    throw new StudyMessage("Check your entry and try again.");
  }
  const value = result.data;
  if (key === "state" || key === "city") {
    const state = schema.state.parse(key === "state" ? value : data.state);
    const city = schema.city.parse(key === "city" ? value : data.city);
    if (!isDistrictOfState(state, city))
      throw new StudyMessage("Choose a district in the selected state.");
    return { state, city };
  }
  if (key === "dateOfBirth") return { dateOfBirth: new Date(value + "T00:00:00.000Z") };
  if (key === "timezone") {
    try {
      new Intl.DateTimeFormat("en", { timeZone: String(value) });
    } catch {
      throw new StudyMessage("Choose a valid time zone such as Asia/Kolkata.");
    }
  }
  if (key === "preferredLanguage" && value === "English") return { preferredLanguage: "en" };
  return { [key]: value === "" ? null : value };
}

export async function mobileProfile(userId: string, op: string, data: Data) {
  if (op === "editProfile") {
    // Keep already installed previews working during the update.
    const changes =
      data.field === undefined
        ? z
            .object({
              name: profileUpdateSchema.shape.name,
              dailyStudyMinutes: profileUpdateSchema.shape.dailyStudyMinutes,
            })
            .parse(data)
        : profilePatch(data);
    const where =
      data.field === "city" ? { id: userId, state: z.string().parse(data.state) } : { id: userId };
    try {
      const saved = await prisma.user.updateMany({ where, data: changes });
      if (!saved.count)
        throw new StudyMessage(
          "Your state changed. Refresh your profile and choose the district again.",
        );
    } catch (e) {
      if ((e as { code?: string }).code === "P2002")
        throw new StudyMessage("That phone number is already in use.");
      throw e;
    }
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select });
  return {
    ...user,
    dateOfBirth: user.dateOfBirth?.toISOString().slice(0, 10),
    preferredLanguage:
      Object.entries(languageCodes).find(([, code]) => code === user.preferredLanguage)?.[0] ??
      user.preferredLanguage,
  };
}

export async function changeMobilePassword(data: Data) {
  const input = z.object({ password: z.string().max(72), confirm: z.string().max(72) }).parse(data);
  const message = await changeOwnPassword("", formOf(input));
  if (!message.startsWith("Password changed.")) throw new StudyMessage(message);
  return { message };
}

export async function preferences(userId: string, book: Book, op: string, data: Data) {
  const scope = data.scope ?? book.active?.code ?? GENERAL;
  if (typeof scope !== "string" || (scope !== GENERAL && !book.dreams.some((d) => d.code === scope)))
    throw new StudyMessage("Choose a saved dream.");
  const prompts = [...interview, ...(scope === GENERAL ? [] : checkIn)];
  const record = await prisma.studentProfile.findUnique({
    where: { userId },
    select: { assessmentProfile: true },
  });
  const profile = profileOf(record?.assessmentProfile);
  const items = prompts
    .filter(([key]) => key !== "score" || profile.exams[scope]?.answers.attempt !== "First attempt")
    .map(([key, label, ...options]) => ({
      key,
      label,
      options,
      value: profile.answers[key] ?? profile.exams[scope]?.answers[key] ?? "",
    }));
  if (op === "savePreference") {
    const item = items.find((i) => i.key === data.field);
    if (!item || !item.options.some((o) => o === data.value))
      throw new StudyMessage("Choose a listed answer.");
    await formAction(() => updatePreferences(formOf({ scope, [item.key]: data.value })));
    return { ok: true };
  }
  return { scope, items };
}
