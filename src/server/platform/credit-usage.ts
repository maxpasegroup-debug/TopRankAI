import { TrainingAllowanceError } from "./ai-quota";
import { insufficientCredits } from "@/shared/activity-prices";
import { type AiFeature } from "./ai-quota";
import { reserveCredit, refundCredit } from "./training-wallet";

export async function withTrainingCredit<T>(
  userId: string,
  feature: AiFeature,
  run: () => Promise<T>,
  completed: (value: T) => boolean,
) {
  const debit = await reserveCredit(userId);
  if (!debit) throw new TrainingAllowanceError(insufficientCredits(0,1));
  let successful = false;
  try {
    const value = await run();
    successful = completed(value);
    return value;
  } finally {
    if (!successful && debit) await refundCredit(userId, debit);
  }
}
