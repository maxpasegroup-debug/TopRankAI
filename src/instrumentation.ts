export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && process.env.RAILWAY_ENVIRONMENT_ID) {
    const { startNotificationDelivery } = await import("./server/platform/notification-worker");
    startNotificationDelivery();
    const { startSiteReviews } = await import("./server/admin/eva-review-worker");
    startSiteReviews();
  }
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && process.env.RAILWAY_ENVIRONMENT_ID && process.env.OPENAI_API_KEY && process.env.ANTHROPIC_API_KEY && process.env.AI_FEATURES_ENABLED !== "false") {
    const { startPaperPreparation } = await import("./server/platform/paper-preparation");
    startPaperPreparation();
  }
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && process.env.AUTH_EMAIL_PROVIDER === "resend") {
    const { startPasswordNoticeDelivery } = await import("./server/auth/notice-worker");
    startPasswordNoticeDelivery();
  }
}
