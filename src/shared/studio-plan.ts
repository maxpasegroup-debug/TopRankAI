import { directoryCategories } from "@/data/exam-directory";
export const levels = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
  "EXTREME",
] as const;
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export type StudioPlan = {
  preferredStartMinutes?: number;
  preferredPapers?: number;
  paperGapMinutes?: number;
  minutes: number;
  intensity: "Light" | "Balanced" | "Focused";
  subjects: string[];
};
export function defaultPlan(minutes = 45): StudioPlan {
  return {
    minutes,
    intensity: "Balanced",
    subjects: [],
  };
}
export function sessionMinutes(plan: StudioPlan, paperMinutes: number) {
  return (
    Math.max(1, paperMinutes) +
    { Light: 5, Balanced: 10, Focused: 15 }[plan.intensity]
  );
}
export function planWeek(plan: StudioPlan) {
  return weekdays.map((day, i) => ({
    day,
    activity: "Daily exam and review",
    subject: plan.subjects.length ? plan.subjects[i % plan.subjects.length] : undefined,
  }));
}
export const goalTitles: Record<string, string> = {
  "civil-services-psc": "Enter public service",
  "banking-insurance": "Build a career in banking",
  "medical-health": "Study medicine",
  "engineering-technology": "Study engineering",
  defence: "Join the armed forces",
  law: "Study law",
  railways: "Build a career in railways",
};
export const goalTitle = (category: string, name: string) =>
  goalTitles[category] ?? "Prepare for " + name;
export const dreamImage = (category: string) =>
  "/brand/studio-art/" + (directoryCategories.some(c => c.slug === category) ? category : "general") + ".svg";
