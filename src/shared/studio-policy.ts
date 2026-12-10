export const studioPolicy = {
  referrals: { percentage: 10, months: 12, validDays: 90, refundDays: 14 },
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
