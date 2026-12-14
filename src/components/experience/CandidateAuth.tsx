"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Motion } from "./Motion";
import { Wordmark } from "./SiteChrome";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PasswordInput } from "@/components/platform/auth/PasswordInput";
import { studentRequest } from "@/components/journey/client";
import { ACCOUNT_POLICY_VERSION, type AccountAgeBand } from "@/shared/account-policy";

export function CandidateAuth({ mode, admin = false }: { mode: "signup" | "login"; admin?: boolean }) {
  const signup = mode === "signup";
  const [step, setStep] = useState(0), [passwordLogin, setPasswordLogin] = useState(admin);
  const [name, setName] = useState(""), [phone, setPhone] = useState(""), [email, setEmail] = useState("");
  const [ageBand, setAgeBand] = useState<AccountAgeBand | "">("");
  const [accepted, setAccepted] = useState(false), [pin, setPin] = useState(""), [confirmPin, setConfirmPin] = useState(""), [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState(""), [proof, setProof] = useState(""), [code, setCode] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [sentAt, setSentAt] = useState(0);
  const inFlight = useRef(false);
  const registration = { name: name.trim(), phone: phone.startsWith("+") ? phone : `+91${phone}`, email, country: "IN", ageBand, termsAccepted: accepted, privacyAccepted: accepted, termsVersion: ACCOUNT_POLICY_VERSION, privacyVersion: ACCOUNT_POLICY_VERSION };
  async function sendCode() {
    if (Date.now() < sentAt) throw new Error("Please wait a minute before requesting another code.");
    const result = await studentRequest<{ challenge: string; resendAfter: number }>("/api/auth/pin", "POST", { action: "requestSignup", registration });
    setChallenge(result.challenge); setSentAt(Date.now() + result.resendAfter * 1000); setStep(1);
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (inFlight.current) return; inFlight.current = true; setBusy(true); setError("");
    try {
      if (!signup) {
        if (passwordLogin) {
          const result = await studentRequest<{ user: { role: string } }>("/api/auth/login", "POST", { email, password });
          if (admin && result.user.role !== "PLATFORM_ADMIN") { await studentRequest("/api/auth/logout", "POST", {}); throw new Error("This account does not have administrator access. Use candidate login."); }
        } else await studentRequest("/api/auth/pin", "POST", { action: "login", phone: registration.phone, pin });
        window.location.assign(admin ? "/admin" : "/workspace"); return;
      }
      if (step === 0) { await sendCode(); return; }
      if (step === 1) { const result = await studentRequest<{ proof: string }>("/api/auth/pin", "POST", { action: "verify", challenge, code }); setProof(result.proof); setStep(2); return; }
      if (pin !== confirmPin) throw new Error("Your PINs do not match.");
      await studentRequest("/api/auth/pin", "POST", { action: "signup", registration, challenge, proof, pin, confirmPin });
      window.location.assign("/app/dream-book");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to continue. Please try again."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  const title = admin ? "Welcome, administrator." : signup ? ["Your next chapter starts here.", "One quick email check.", "Make your account yours."][step] : "Good to have you back.";
  return <Motion className="rank-auth"><header className="rank-auth-header"><Wordmark /><div><ThemeToggle /><Link href="/">Back to home ↗</Link></div></header><main className="rank-auth-layout"><aside className="rank-auth-story" data-enter><span className="rank-eyebrow">{admin ? "TOPRANK OPERATIONS" : "FOR THE GOALS THAT MATTER TO YOU"}</span><h1>{admin ? <>A clear view.<br /><em>A better platform.</em></> : <>Your ambition<br />deserves<br /><em>a daily plan.</em></>}</h1><p>{admin ? "Manage candidates, review exam content and support the preparation experience." : "Turn ‘I should be studying’ into ‘I know what to do next’. Make space for every exam you’re working toward."}</p><div className="rank-auth-art"><div className="rank-art-circle" /><span className="rank-art-star" data-float>✳</span><div className="rank-auth-note"><span>YOUR PREPARATION LOOP</span><strong>Learn → Attempt<br />Review → Repeat</strong><small>One purposeful session at a time.</small></div></div><div className="rank-auth-values"><span>↗ Multiple exams</span><span>◈ Your own pace</span><span>✓ Real progress</span></div></aside><section className="rank-auth-form-panel" data-enter><div className="rank-auth-form-head"><span className="rank-eyebrow">{admin ? "ADMIN LOGIN" : signup ? "CREATE YOUR CANDIDATE ACCOUNT" : "CANDIDATE LOGIN"}</span>{signup && <div className="rank-auth-steps">{["Your details", "Verify email", "Secure account"].map((label, i) => <span className={step >= i ? "active" : ""} key={label}><b>{i < step ? "✓" : i + 1}</b>{label}</span>)}</div>}<h2>{title}</h2><p>{signup ? ["Tell us a little about yourself. Next, we’ll help you choose your exams and set a preparation level for each.", `Enter the six-digit code sent to ${email}. Check spam if it hasn’t arrived.`, "Choose a six-digit PIN for your future logins. Avoid repeated digits or simple sequences."][step] : admin ? "Sign in with your administrator email and password." : "Your exams, study plan and saved progress are waiting."}</p></div><form onSubmit={submit} className="rank-auth-form"><fieldset disabled={busy}>
      {signup && step === 0 && <><label>Full name<input required autoComplete="name" minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="What should we call you?" /></label><label>Email address<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label><div className="rank-form-row"><label>Mobile number<input required type="tel" autoComplete="tel" pattern="(\+[1-9][0-9]{7,14}|[0-9]{10})" value={phone} onChange={e => setPhone(e.target.value.replace(/[\s()-]/g, ""))} placeholder="10-digit Indian number" /></label><label>Age group<select required value={ageBand} onChange={e => setAgeBand(e.target.value as AccountAgeBand)}><option value="">Select your age</option><option value="15_TO_17">15 to 17</option><option value="18_PLUS">18 or older</option></select></label></div><p className="rank-form-hint">Preparing for competitive exams in India · Country: India</p><label className="rank-checkbox"><input type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)} /><span>I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Notice</Link>.</span></label></>}
      {signup && step === 1 && <><label>Email verification code<input className="rank-code-input" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} placeholder="000000" /></label><button type="button" className="rank-link-button" onClick={async () => { setError(""); setBusy(true); try { await sendCode(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>Resend code</button></>}
      {signup && step === 2 && <><label>Create a six-digit PIN<PasswordInput required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} /></label><label>Confirm your PIN<PasswordInput required inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6}" maxLength={6} value={confirmPin} onChange={e => setConfirmPin(e.target.value)} /></label><div className="rank-form-callout"><strong>Next up: your exam goals</strong><p>Choose multiple exams, set your target year, and pick Beginner, Intermediate or Intensive preparation for each.</p></div></>}
      {!signup && (passwordLogin ? <><label>Email address<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label><label>Password<PasswordInput required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label></> : <><label>Mobile number<input required type="tel" autoComplete="username" value={phone} onChange={e => setPhone(e.target.value.replace(/[\s()-]/g, ""))} placeholder="10-digit Indian number or +91…" /></label><label>Six-digit PIN<PasswordInput required autoComplete="current-password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e => setPin(e.target.value)} /></label></>)}
      {error && <p className="rank-form-error" role="alert">{error}</p>}<button className="rank-button" type="submit" disabled={busy}>{busy ? "Please wait…" : signup ? ["Continue & verify email", "Verify my email", "Create account & choose exams"][step] : admin ? "Open admin dashboard" : "Continue my preparation"}<span>↗</span></button></fieldset></form>
      {signup ? <p className="rank-auth-switch">Already preparing with us? <Link href="/login">Log in</Link></p> : <><div className="rank-auth-switch"><Link href="/recover-account">Recover your account</Link>{!admin && <button className="rank-link-button" onClick={() => { setPasswordLogin(!passwordLogin); setError(""); }}>{passwordLogin ? "Use mobile & PIN" : "Use email & password"}</button>}</div><p className="rank-auth-switch">{admin ? <Link href="/login">Go to candidate login ↗</Link> : <>New to TopRank? <Link href="/signup">Create your account ↗</Link></>}</p></>}<p className="rank-auth-bottom">Your goals belong to you. Your data stays private.</p></section></main><footer className="rank-auth-legal"><span>© {new Date().getFullYear()} TopRank</span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer></Motion>;
}
