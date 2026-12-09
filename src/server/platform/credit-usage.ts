import { requireStudyAccess } from "./study-access";
import { assertAiRoom, type AiFeature } from "./ai-quota";
import { reserveCredit, refundCredit } from "./training-wallet";

export async function withTrainingCredit<T>(
  userId: string,
  feature: AiFeature,
  run: () => Promise<T>,
  completed: (value: T) => boolean,
) {
  await requireStudyAccess(userId);
  const debit = await reserveCredit(userId);
  if (!debit) await assertAiRoom(userId, feature);
  let successful = false;
  try {
    const value = await run();
    successful = completed(value);
    return value;
  } finally {
    if (!successful && debit) await refundCredit(userId, debit);
  }
}
