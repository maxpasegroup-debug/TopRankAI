import { getCountries, getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";

const names = new Intl.DisplayNames(["en"], { type: "region" });
export const phoneCountries = getCountries().map(code => ({
  code, name: names.of(code) ?? code, dial: "+" + getCountryCallingCode(code),
})).sort((a, b) => a.name.localeCompare(b.name, "en"));

export function restorePhone(value: string, savedCountry?: string) {
  const country = savedCountry && isSupportedCountry(savedCountry) ? savedCountry as CountryCode : "IN";
  const parsed = value.trim().startsWith("+") ? parsePhoneNumberFromString(value, { extract: false }) : undefined;
  if (!parsed) return { country, number: value };
  const possible = parsed.getPossibleCountries();
  const resolved = parsed.country ?? (possible.includes(country) ? country : possible[0]);
  return resolved ? { country: resolved, number: parsed.nationalNumber.toString() } : { country, number: value };
}

export function internationalPhone(value: string, country: CountryCode) {
  if (!value.trim()) return "";
  const parsed = parsePhoneNumberFromString(value, { defaultCountry: country, extract: false });
  return parsed?.isPossible() && !parsed.ext ? parsed.number : undefined;
}
