export const levels = [
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
  "EXTREME",
] as const;
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export type StudioPlan = {
  days: number[];
  minutes: number;
  frequency: number;
  intensity: "Light" | "Balanced" | "Focused";
  subjects: string[];
};
export function defaultPlan(minutes = 45): StudioPlan {
  return {
    days: [0, 1, 2, 3, 4],
    minutes,
    frequency: 3,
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
  const sorted = [...new Set(plan.days)].sort((a, b) => a - b);
  const practice = new Set(
    Array.from(
      { length: Math.min(plan.frequency, sorted.length) },
      (_, i) =>
        sorted[
          Math.floor(
            (i * sorted.length) / Math.min(plan.frequency, sorted.length),
          )
        ],
    ),
  );
  return weekdays.map((day, i) => ({
    day,
    activity: practice.has(i)
      ? "Practice and review"
      : sorted.includes(i)
        ? "Study and revise"
        : "Rest",
    subject: sorted.includes(i)
      ? plan.subjects[sorted.indexOf(i) % Math.max(1, plan.subjects.length)]
      : undefined,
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
  ({
    "civil-services-psc": "/brand/workspace/public-service.webp",
    "central-recruitment": "/brand/exams/civic.webp",
    "banking-insurance": "/brand/workspace/banking.webp",
    defence: "/brand/exams/defence.webp",
    railways: "/brand/exams/railways.webp",
    "medical-health": "/brand/exams/medical.webp",
    "engineering-technology": "/brand/exams/engineering.webp",
    "design-architecture": "/brand/exams/design.webp",
    law: "/brand/exams/law.webp",
    "agriculture-veterinary": "/brand/exams/agriculture.webp",
    management: "/brand/exams/finance.webp",
    "hospitality-travel": "/brand/exams/hospitality.webp",
  })[category] ?? "/brand/future-campus.webp";
