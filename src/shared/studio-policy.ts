export const studioPolicy = {
  referrals: { firstSubscription: 50, renewal: 10 },
};
export function monthsAfter(date: Date, count: number) {
  const next = new Date(date),
    day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + count);
  const last = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  next.setUTCDate(Math.min(day, last));
  return next;
}
