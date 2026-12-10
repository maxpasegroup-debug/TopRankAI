import { ResetLinkRequest } from "@/components/account/ResetLinkRequest";

export function PasswordSettings({ email }: { email: string }) {
  return <section className="tp-card tp-card-pad tp-stack tp-gap-14">
    <h2>Reset password</h2>
    <ResetLinkRequest email={email} />
  </section>;
}
