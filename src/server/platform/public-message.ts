import { TrainingAllowanceError } from "./ai-quota";
import { ValidationApiError } from "../api/errors";

// Return only messages intentionally written for the learner.
export class StudyMessage extends Error {}
export function publicMessage(error: unknown, fallback: string) {
  return error instanceof StudyMessage || error instanceof TrainingAllowanceError || error instanceof ValidationApiError
    ? error.message : fallback;
}
