import { logger } from "@/server/logger";
import { readRecoveryConfig } from "./recovery";
import { deliverPasswordNotices } from "./password-notices";

let timer: NodeJS.Timeout | undefined;

export function startPasswordNoticeDelivery() {
  if (timer) return;
  let busy = false;
  timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await deliverPasswordNotices(readRecoveryConfig());
    } catch {
      logger.warn("Password notification delivery is unavailable.");
    } finally {
      busy = false;
    }
  }, 60_000);
  timer.unref();
}
