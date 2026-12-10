export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build" && process.env.AUTH_EMAIL_PROVIDER === "resend") {
    const { startPasswordNoticeDelivery } = await import("./server/auth/notice-worker");
    startPasswordNoticeDelivery();
  }
}
