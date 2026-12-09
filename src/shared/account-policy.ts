export const ACCOUNT_POLICY_VERSION = "2026-11-08-draft";
export const ACCOUNT_OPERATING_ENTITY = "TOP RANK AI PRIVATE LIMITED";
export const accountCountries = ["IN"] as const;
export const registrationAgeBands = ["15_TO_17", "18_PLUS"] as const;
export const accountAgeBands = ["UNDER_13", "13_TO_17", ...registrationAgeBands] as const;
export const minimumRegistrationAge = 15;

export function latestEligibleBirthDate(age = minimumRegistrationAge, now = new Date()) {
  // Account eligibility follows the calendar date in India.
  const today = new Date(now.getTime() + 330 * 60_000);
  const year = today.getUTCFullYear() - age;
  const month = today.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(today.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}
export type AccountCountry = typeof accountCountries[number];
export type AccountAgeBand = typeof accountAgeBands[number];

// Existing guardian-linked accounts retain their recorded authorization.
export function needsGuardian(ageBand: AccountAgeBand) {
  return ageBand === "UNDER_13" || ageBand === "13_TO_17";
}
