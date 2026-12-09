import { ACCOUNT_OPERATING_ENTITY } from "./account-policy";

export const company = {
  name: ACCOUNT_OPERATING_ENTITY,
  email: "hello@toprankai.online",
  cin: "U85499KL2026PTC107440",
  incorporated: "22 October 2026",
  mailingAddress: [
    "39/2475-B1, Suite N67, LR Towers",
    "SJRRA 104, Palarivattom",
    "Ernakulam, Ernakulam – 682025",
    "Kerala, India",
  ],
} as const;

// A publication date records editorial changes independently of account consent.
export const policyUpdated = { iso: "2026-12-09", label: "9 December 2026" };

export function contactEmail(subject?: string) {
  return (
    "mailto:" +
    company.email +
    (subject ? "?subject=" + encodeURIComponent(subject) : "")
  );
}
