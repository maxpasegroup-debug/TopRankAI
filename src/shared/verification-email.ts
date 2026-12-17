// A repeated final "m" is valid email syntax, but it sends the OTP outside Gmail.
// Require an explicit correction so we never silently redirect a verification code.
export function gmailCorrection(email: string) {
  const address = email.trim();
  return /^[^@\s]+@gmail\.comm+$/i.test(address)
    ? address.slice(0, address.indexOf("@")) + "@gmail.com"
    : null;
}

export const gmailTypoMessage = "Check the end of your email address. Gmail addresses end in @gmail.com.";
