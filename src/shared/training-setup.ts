import type { DailyLevel } from "./daily-workload";
import type { StudioPlan } from "./studio-plan";

export const startingPoints = ["Starting from scratch", "Building consistency", "Preparing under exam conditions"] as const;
export const intensities = ["Light", "Balanced", "Focused"] as const;
export const startingAdvice = {
  "Starting from scratch": "Read the explanations after your first paper and choose one concept to revisit.",
  "Building consistency": "Use the same start time tomorrow and compare the questions you missed.",
  "Preparing under exam conditions": "Work to the timer, then review any questions that slowed you down.",
};
export const confidenceLevels = ["Finding my feet", "Fairly confident", "Very confident"] as const;
export type Confidence = typeof confidenceLevels[number];
export const priorExperiences = ["It went well", "Mixed", "It was difficult"] as const;
export type PriorAttempt = ({kind:"first"} | {kind:"returning"; experience:typeof priorExperiences[number]; rank:number|null}) & {confidence?:Confidence};
export type Routine = {
  code: string;
  date: string;
  level: DailyLevel;
  minutes: number;
  papers: number;
  start: number;
  gap?: number;
};
export type SetupExam = Routine & {
  name: string;
  guideOnly: boolean;
  priorAttempt?: PriorAttempt;
};
export type SetupAnswers = {
  startingPoint: (typeof startingPoints)[number];
  intensity: StudioPlan["intensity"];
  firstExam: string;
  routines: (Routine & {priorAttempt:PriorAttempt})[];
};
