// Context types only. No assessment data, backend or AI provider dependency.
export type RobotPhase = "loading" | "welcome" | "question" | "saving" | "preparing" | "between" | "section" | "review" | "submitting" | "complete" | "error" | "unavailable";
export type RobotContext = {
  phase: RobotPhase;
  questionKey?: string;
  sectionKey?: string;
  sectionTitle?: string;
  selectionKey?: string;
  backgroundPreparing?: boolean;
  breakSaved?: boolean;
};
