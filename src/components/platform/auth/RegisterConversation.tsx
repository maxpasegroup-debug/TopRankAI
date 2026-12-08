"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/platform/Icon";
import { PasswordInput } from "@/components/platform/auth/PasswordInput";
import { EvaCompanion } from "@/components/eva/eva-companion";
import { toast } from "@/components/platform/AppToaster";
import { ImageDropzone } from "@/components/platform/ImageDropzone";
import { registerCandidate, requestRegistrationCode, saveRegistrationPassword } from "@/server/actions/auth";
import { clearRegistrationDraft, readRegistrationDraft, writeRegistrationDraft } from "./registration-draft";
import { educationStages, indianStates, languages } from "@/shared/india";
import { districtsFor } from "@/shared/india-districts";

type RegistrationExam = {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  subjectNames: string[];
  dailyTestQuestions: number;
  dailyTestMinutes: number;
  parts: { code: string; name: string; sectionNames: string[]; durationMinutes: number; totalQuestions: number; totalMarks: number; verified: boolean }[];
};

type Group = { name: string; slug: string; exams: RegistrationExam[] };

type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXTREME";
type Selected = { examId: string; partCode?: string; level: Level; targetYear: number; dailyMinutes: number };

const levels: { value: Level; label: string; minutes: number; hint: string }[] = [
  { value: "BEGINNER", label: "Beginner", minutes: 30, hint: "1 full paper a day" },
  { value: "INTERMEDIATE", label: "Intermediate", minutes: 45, hint: "2 full papers a day" },
  { value: "ADVANCED", label: "Advanced", minutes: 90, hint: "3 full papers a day" },
  { value: "EXTREME", label: "Extreme", minutes: 120, hint: "4 full papers a day" },
];

const genders = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "NON_BINARY", label: "Non-binary" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

/** One question per screen. `intro` welcomes, `review` confirms. */
const stepOrder = [
  "intro",
  "name",
  "email",
  "password",
  "phone",
  "dob",
  "gender",
  "state",
  "district",
  "education",
  "language",
  "photo",
  "exams",
  "plan",
  "review",
] as const;

type Step = (typeof stepOrder)[number];

const prompts: Record<Step, { question: string; detail: string }> = {
  intro: {
    question: "Let's get to know you.",
    detail: "About two minutes of questions. Everything you tell me shapes your workspace, and nothing is shared with other candidates.",
  },
  name: { question: "What should I call you?", detail: "Your full name, as you want it to appear on your account." },
  email: { question: "Where can I reach you?", detail: "Your sign-in email and where account notices go. I will not send marketing." },
  password: { question: "Choose a password.", detail: "At least 8 characters. Only you will know it." },
  phone: { question: "What is your mobile number?", detail: "Optional. Used only if support needs to reach you." },
  dob: { question: "When were you born?", detail: "Self-registration is currently for candidates aged 18 and over." },
  gender: { question: "How do you identify?", detail: "Optional. It is only used in anonymised statistics." },
  state: { question: "Which state or union territory are you in?", detail: "Used to pick your district next, and to show local exam dates." },
  district: { question: "Which district?", detail: "The list follows the state you chose." },
  education: { question: "What are you studying right now?", detail: "This sets the baseline difficulty of your first papers." },
  language: { question: "Which language do you prefer?", detail: "Your interface stays in English for now; this records your preference." },
  photo: { question: "Add a profile picture?", detail: "Optional. A clear square photo works best. You can add one later." },
  exams: { question: "Which exams are you preparing for?", detail: "Open a category to choose your exams and papers. You can add up to eight exams to your study plan." },
  plan: { question: "How hard should each exam push you?", detail: "Each level sets how many full papers you get a day and a daily study target." },
  review: { question: "Does this look right?", detail: "Check your details and accept the terms. We will email a verification code before creating your account." },
};

type SavedCredential = {id: string; email: string};
export function RegisterConversation({ groups, currentYear, initialExam, verifyEmail, savedCredential }: { verifyEmail: boolean; groups: Group[]; currentYear: number; initialExam?: RegistrationExam; savedCredential: SavedCredential | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [index, setIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [account, setAccount] = useState({ name: "", email: "", password: "", confirm: "", phone: "" });
  const [verification, setVerification] = useState<{email:string;challenge:string;expiresAt:number} | null>(null);
  const [credential, setCredential] = useState<SavedCredential | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const completed = useRef(false);
  const returnToReview = useRef(false);
  const [code, setCode] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const normalizedEmail = account.email.trim().toLowerCase();
  const awaitingCode = verification?.email === normalizedEmail;
  useEffect(() => {
    if (!resendAt) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setResendAt(0);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);
  const [profile, setProfile] = useState({
    dateOfBirth: "",
    gender: "PREFER_NOT_TO_SAY",
    state: "",
    district: "",
    education: "Class 12",
    preferredLanguage: "English",
    avatarUrl: "",
  });
  const [selected, setSelected] = useState<Selected[]>(initialExam ? [{ examId: initialExam.id, partCode: initialExam.parts[0]?.code, level: "INTERMEDIATE", targetYear: currentYear + 1, dailyMinutes: 45 }] : []);
  const [accepted, setAccepted] = useState(false);

  const step = stepOrder[index];
  const phase = index < stepOrder.indexOf("dob") ? 0 : index < stepOrder.indexOf("exams") ? 1 : 2;
  const answerArea = useRef<HTMLFormElement>(null);

  const maxDob = useMemo(() => {
    const date = new Date(currentYear - 18, new Date().getMonth(), new Date().getDate());
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }, [currentYear]);

  const districts = useMemo(() => districtsFor(profile.state), [profile.state]);

  const examById = useMemo(() => {
    const map = new Map<string, RegistrationExam>();
    for (const group of groups) for (const exam of group.exams) map.set(exam.id, exam);
    return map;
  }, [groups]);

  useEffect(() => {
    const draft = readRegistrationDraft();
    if (draft) {
      const resumed = savedCredential?.id === draft.credentialId && savedCredential?.email === draft.email.trim().toLowerCase() ? savedCredential : null;
      setAccount({name:draft.name,email:draft.email,phone:draft.phone,password:"",confirm:""});
      setProfile(draft.profile);
      setSelected(draft.selected.filter(item => examById.has(item.examId)));
      setAccepted(draft.accepted);
      setCredential(resumed);
      setVerification(draft.verification && draft.verification.expiresAt > Date.now() ? draft.verification : null);
      setResendAt(draft.resendAt);
      setIndex(Math.max(0, stepOrder.findIndex(item => item === draft.step)));
    }
    setDraftReady(true);
    // Read once on entry. Server actions can refresh the surrounding page in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftReady || completed.current || step === "intro" && !account.name && !account.email) return;
    writeRegistrationDraft({
      touched: Date.now(), step, name:account.name, email:account.email, phone:account.phone,
      profile, selected, accepted, credentialId: credential?.id ?? null, verification, resendAt,
    });
  }, [draftReady, step, account.name, account.email, account.phone, profile, selected, accepted, credential, verification, resendAt]);

  useEffect(() => {
    if (!verification) return;
    const expires = window.setTimeout(() => { setVerification(null); setCode(""); }, Math.max(0, verification.expiresAt - Date.now()));
    return () => window.clearTimeout(expires);
  }, [verification]);

  useEffect(() => {
    const first = answerArea.current?.querySelector<HTMLElement>("summary, input:not([type=hidden]), select, textarea");
    // Focus follows the question so the flow can be completed from the keyboard.
    (first ?? document.getElementById("registration-question"))?.focus({ preventScroll: true });
  }, [index]);

  function update<K extends keyof typeof profile>(key: K, value: (typeof profile)[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function toggleExam(exam: RegistrationExam) {
    setSelected((current) => {
      if (current.some((item) => item.examId === exam.id)) return current.filter((item) => item.examId !== exam.id);
      return [...current, { examId: exam.id, partCode: exam.parts[0]?.code, level: "INTERMEDIATE", targetYear: currentYear + 1, dailyMinutes: 45 }];
    });
  }

  function setLevel(examId: string, level: Level) {
    const minutes = levels.find((item) => item.value === level)?.minutes ?? 45;
    setSelected((current) => current.map((item) => (item.examId === examId ? { ...item, level, dailyMinutes: minutes } : item)));
  }

  function selectPaper(examId: string, partCode: string) {
    setSelected(current => current.map(item => item.examId === examId ? { ...item, partCode } : item));
  }

  function problem(): string | null {
    if (step === "name" && account.name.trim().length < 2) return "Tell me your name so I can set up your account.";
    if (step === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(account.email)) return "That email does not look complete. Check it and try again.";
    if (step === "password" && !credential && account.password.length < 8) return "Use at least 8 characters for your password.";
    if (step === "password" && account.password !== account.confirm) return "The two passwords do not match.";
    if (step === "phone" && account.phone.trim() && !/^[+]?[0-9 -]{7,16}$/.test(account.phone.trim())) {
      return "Enter a phone number such as +91 98765 43210, or skip this step.";
    }
    if (step === "dob" && !profile.dateOfBirth) return "Choose your date of birth.";
    if (step === "dob" && profile.dateOfBirth > maxDob) return "Self-registration is available for candidates aged 18 and over.";
    if (step === "state" && !profile.state) return "Choose your state or union territory.";
    if (step === "district" && !profile.district) return "Choose your district.";
    if (step === "exams" && !selected.length) return "Choose at least one exam.";
    if (step === "review" && !accepted) return "Accept the terms and privacy notice to create the account.";
    return null;
  }

  function goTo(next: number) {
    setError("");
    setIndex(Math.max(0, Math.min(stepOrder.length - 1, next)));
  }

  function next() {
    const issue = problem();
    if (issue) {
      setError(issue);
      return;
    }
    if (step === "password" && verifyEmail && !credential) {
      startTransition(async () => {
        try {
          const result = await saveRegistrationPassword(normalizedEmail, account.password);
          if (!result.ok) { setError(result.message); return; }
          setCredential(result.saved);
          setAccount(current => ({...current, password:"", confirm:""}));
          goTo(returnToReview.current ? stepOrder.indexOf("review") : index + 1);
          returnToReview.current = false;
        } catch { setError("Could not save your password. Check your connection and try again."); }
      });
      return;
    }
    goTo(index + 1);
  }

  function skip() {
    if (step === "phone") setAccount({ ...account, phone: "" });
    if (step === "photo") update("avatarUrl", "");
    goTo(index + 1);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (step === "review") {
      createAccount();
      return;
    }
    next();
  }

  function emailCode() {
    setError("");
    startTransition(async () => {
      try {
        const result = await requestRegistrationCode(normalizedEmail);
        if (!result.ok) {setError(result.message); return;}
        setVerification({email:normalizedEmail,challenge:result.challenge,expiresAt:Date.now() + 600_000});
        setCode("");
        setRemaining(60);
        setResendAt(Date.now() + 60_000);
      } catch {
        setError("We could not send the email. Check your connection and try again.");
      }
    });
  }

  function createAccount() {
    const issue = problem();
    if (issue) {
      setError(issue);
      return;
    }
    if (!credential && !account.password) {
      returnToReview.current = true;
      goTo(stepOrder.indexOf("password")); setError("Please confirm your password again. Your other answers are saved."); return;
    }
    if (verifyEmail && (!awaitingCode || !verification)) { emailCode(); return; }
    if (verifyEmail && !/^[0-9]{6}$/.test(code)) { setError("Enter the six-digit code from your email."); return; }
    const toastId = toast.loading("Creating your account…");
    startTransition(async () => {
      try {
        const result = await registerCandidate({
          name: account.name.trim(),
          email: account.email.trim().toLowerCase(),
          ...(credential ? {} : {password: account.password}),
          phone: account.phone.trim(),
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          state: profile.state,
          city: profile.district,
          education: profile.education,
          preferredLanguage: profile.preferredLanguage,
          avatarUrl: profile.avatarUrl.trim(),
          termsAccepted: true,
          privacyAccepted: true,
          exams: selected.map((item) => ({
            examId: item.examId,
            partCode: item.partCode,
            level: item.level,
            targetYear: item.targetYear,
            dailyMinutes: item.dailyMinutes,
          })),
        }, verifyEmail && verification ? { challenge: verification.challenge, code } : undefined, credential?.id);
        if (!result.ok) {
          if (result.field === "password") { returnToReview.current = true; setCredential(null); goTo(stepOrder.indexOf("password")); }
          setError(result.message);
          toast.error(result.message, { id: toastId });
          return;
        }
        completed.current = true;
        clearRegistrationDraft();
        toast.success("Account created. Opening your dashboard…", { id: toastId });
        router.replace(result.redirectTo);
        router.refresh();
      } catch {
        setError("We couldn’t complete your request. Please try again.");
        toast.error("Unable to create your account. Please try again.", { id: toastId });
      }
    });
  }

  function answerFor(id: Step): string {
    switch (id) {
      case "name": return account.name.trim();
      case "email": return account.email.trim();
      case "password": return "••••••••";
      case "phone": return account.phone.trim() || "Skipped";
      case "dob": return profile.dateOfBirth
        ? new Date(`${profile.dateOfBirth}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "";
      case "gender": return genders.find((gender) => gender.value === profile.gender)?.label ?? profile.gender;
      case "state": return profile.state;
      case "district": return profile.district;
      case "education": return profile.education;
      case "language": return profile.preferredLanguage;
      case "photo": return profile.avatarUrl ? "Picture added" : "Skipped";
      case "exams": return selected.map(item => {
        const exam = examById.get(item.examId);
        const name = exam?.shortName ?? exam?.name ?? "Exam";
        const paper = exam?.parts.find(part => part.code === item.partCode) ?? exam?.parts[0];
        return paper ? `${name} · ${paper.name}` : name;
      }).join("\n");
      case "plan": return `${selected.length} exam${selected.length === 1 ? "" : "s"} set`;
      default: return "";
    }
  }

  function planSummary(): string {
    return selected
      .map((item) => {
        const exam = examById.get(item.examId);
        const label = exam?.shortName ?? exam?.name ?? "Exam";
        const level = levels.find((entry) => entry.value === item.level)?.label ?? item.level;
        return `${label}: ${level}, ${item.targetYear}, ${item.dailyMinutes} min/day`;
      })
      .join(" · ");
  }

  const progress = Math.round(((index + 1) / stepOrder.length) * 100);

  return (
    <section
      className="tp-auth-form-surface flex w-full min-w-0 flex-col"
      aria-labelledby="registration-question"
      data-step={step}
    >
      <header className="flex items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <EvaCompanion compact context={{ phase: pending || uploading ? "saving" : "question", selectionKey: step }} />
          <span className="min-w-0">
            <strong className="block truncate text-[13.5px] font-bold text-ink">EVA · TopRank guide</strong>
            <small className="block truncate text-[11px] text-muted">Creating your account</small>
          </span>
        </div>
        <Link className="tp-btn tp-btn-ghost tp-btn-sm" href="/" aria-label="Close registration">
          <Icon name="x" size={15} /> <span className="hidden min-[420px]:inline">Close</span>
        </Link>
      </header>

      <ol className="signup-phases" aria-label="Registration stages">
        {["Account", "Profile", "Study plan"].map((label, i) => <li key={label} aria-current={phase === i ? "step" : undefined} data-done={phase > i}>
          {phase > i ? <Icon name="check" size={14}/> : <span>{i+1}</span>}{label}
        </li>)}
      </ol>
      <div className="h-1 w-full bg-surface-3" aria-hidden="true">
        <div className="h-full bg-brand transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="tp-question-heading px-4 pt-4 sm:px-5" key={step}>
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
          {step === "intro" ? "Welcome" : step === "review" ? "One last check" : `Question ${index} of ${stepOrder.length - 2}`}
        </p>
        <h1 id="registration-question" tabIndex={-1} className="text-[clamp(19px,3.6vw,23px)] font-bold leading-tight tracking-[-0.02em] text-ink" aria-live="polite">
          {prompts[step].question}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{step === "review" && !verifyEmail ? "Check your details and accept the terms to open your workspace." : prompts[step].detail}</p>
      </div>

      <form ref={answerArea} aria-busy={pending || uploading} aria-describedby={error ? "registration-error" : undefined} onChange={() => setError("")} className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-4 sm:px-5" onSubmit={submit}>
        {step === "intro" && initialExam ? <p className="tp-selected-context"><Icon name="check" size={17}/><span><strong>{initialExam.shortName ?? initialExam.name}</strong> is selected. You can change it when you reach your exam choices.</span></p> : null}
        {step === "intro" ? (
          <ul className="grid gap-2 text-[13px] text-muted">
            {[
              "Your name, contact details and where you study",
              "Your state and district, from a list",
              "A profile picture, if you want one",
              "The exams you are preparing for and how hard to push",
            ].map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-0.5 text-ok"><Icon name="check" size={15} /></span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {step === "name" ? (
          <label className="tp-field">
            <span className="tp-label">Full name</span>
            <input
              className="tp-input"
              value={account.name}
              onChange={(event) => setAccount({ ...account, name: event.target.value })}
              autoComplete="name"
              placeholder="e.g. Ananya Menon"
              maxLength={120}
              required
            />
          </label>
        ) : null}

        {step === "email" ? (
          <label className="tp-field">
            <span className="tp-label">Email address</span>
            <input
              className="tp-input"
              type="email"
              value={account.email}
              onChange={(event) => {
                if (event.target.value.trim().toLowerCase() !== normalizedEmail) {
                  setCredential(null); setVerification(null); setCode(""); setResendAt(0); setRemaining(0);
                }
                setAccount({ ...account, email: event.target.value });
              }}
              autoComplete="email"
              placeholder="you@example.com"
              maxLength={254}
              required
            />
          </label>
        ) : null}

        {step === "password" && credential ? <div className="tp-stack">
          <p>Your password is saved for this registration.</p>
          <button type="button" className="tp-text-link" onClick={() => setCredential(null)}>Change password</button>
        </div> : step === "password" ? (
          <div className="grid gap-3 min-[420px]:grid-cols-2">
            <label className="tp-field">
              <span className="tp-label">Password</span>
              <PasswordInput
                className="tp-input"
                value={account.password}
                onChange={(event) => setAccount({ ...account, password: event.target.value })}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </label>
            <label className="tp-field">
              <span className="tp-label">Confirm password</span>
              <PasswordInput
                className="tp-input"
                value={account.confirm}
                onChange={(event) => setAccount({ ...account, confirm: event.target.value })}
                autoComplete="new-password"
                placeholder="Type it again"
                minLength={8}
                required
              />
            </label>
          </div>
        ) : null}

        {step === "phone" ? (
          <label className="tp-field">
            <span className="tp-label">Mobile number <span className="tp-faint">(optional)</span></span>
            <input
              className="tp-input"
              value={account.phone}
              onChange={(event) => setAccount({ ...account, phone: event.target.value })}
              autoComplete="tel"
              inputMode="tel"
              placeholder="+91 98765 43210"
            />
          </label>
        ) : null}

        {step === "dob" ? (
          <label className="tp-field">
            <span className="tp-label">Date of birth</span>
            <input
              className="tp-input"
              type="date"
              max={maxDob}
              value={profile.dateOfBirth}
              onChange={(event) => update("dateOfBirth", event.target.value)}
              required
            />
          </label>
        ) : null}

        {step === "gender" ? (
          <div className="grid gap-2 min-[420px]:grid-cols-2">
            {genders.map((gender) => (
              <button
                key={gender.value}
                type="button"
                className="tp-choice"
                data-active={profile.gender === gender.value}
                onClick={() => {
                  update("gender", gender.value);
                  goTo(index + 1);
                }}
              >
                {gender.label}
              </button>
            ))}
          </div>
        ) : null}

        {step === "state" ? (
          <label className="tp-field">
            <span className="tp-label">State or union territory</span>
            <select
              className="tp-select"
              value={profile.state}
              onChange={(event) => {
                const state = event.target.value;
                setProfile((current) => ({ ...current, state, district: "" }));
                // Keep the selection in place so arrow-key navigation does not advance the form.
              }}
              required
            >
              <option value="">Choose a state</option>
              {indianStates.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
        ) : null}

        {step === "district" ? (
          <label className="tp-field">
            <span className="tp-label">District in {profile.state}</span>
            <select
              className="tp-select"
              value={profile.district}
              onChange={(event) => {
                update("district", event.target.value);
                // Continue explicitly after choosing a district.
              }}
              required
            >
              <option value="">Choose a district</option>
              {districts.map((district) => <option key={district} value={district}>{district}</option>)}
            </select>
            <span className="tp-hint">{districts.length} districts in the list. Go back to change your state.</span>
          </label>
        ) : null}

        {step === "education" ? (
          <div className="grid gap-2 min-[420px]:grid-cols-2">
            {educationStages.map((stage) => (
              <button
                key={stage}
                type="button"
                className="tp-choice"
                data-active={profile.education === stage}
                onClick={() => {
                  update("education", stage);
                  goTo(index + 1);
                }}
              >
                {stage}
              </button>
            ))}
          </div>
        ) : null}

        {step === "language" ? (
          <div className="grid gap-2 min-[420px]:grid-cols-2">
            {languages.map((language) => (
              <button
                key={language}
                type="button"
                className="tp-choice"
                data-active={profile.preferredLanguage === language}
                onClick={() => {
                  update("preferredLanguage", language);
                  goTo(index + 1);
                }}
              >
                {language}
              </button>
            ))}
          </div>
        ) : null}

        {step === "photo" ? (
          <ImageDropzone value={profile.avatarUrl} onChange={(url) => update("avatarUrl", url)} onBusyChange={setUploading} />
        ) : null}

        {step === "exams" ? (
          <div className="grid gap-3">
            <p className="text-sm text-muted" role="status">{examById.size} exams available · {selected.length} selected</p>
            <div className="grid max-h-[50svh] gap-2 overflow-y-auto p-1">
              {groups.map(group => {
                const chosen = group.exams.filter(exam => selected.some(item => item.examId === exam.id));
                return (
                  <details key={group.slug} className="group rounded-sm border border-line">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm text-ink [&::-webkit-details-marker]:hidden">
                      <span className="grid gap-0.5">
                        <strong>{group.name}</strong>
                        <span className="text-xs text-muted">{chosen.length ? chosen.map(exam => exam.shortName ?? exam.name).join(", ") : `${group.exams.length} exam${group.exams.length === 1 ? "" : "s"}`}</span>
                      </span>
                      <span aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"><Icon name="chevron-down" size={17}/></span>
                    </summary>
                    <div className="grid gap-2 px-3 pb-3">{group.exams.map(exam => {
                      const choice = selected.find(item => item.examId === exam.id);
                      const name = exam.shortName ?? exam.name;
                      const paper = exam.parts.find(part => part.code === choice?.partCode) ?? exam.parts[0];
                      return <div key={exam.id}>
                        <label className="tp-exam-option" data-selected={Boolean(choice)}>
                          <input type="checkbox" aria-label={name} checked={Boolean(choice)} disabled={!choice && selected.length >= 8} onChange={() => toggleExam(exam)} />
                          <span className="tp-grow min-w-0">
                            <strong className="block text-sm text-ink">{name}</strong>
                            <span className="block text-xs text-muted">{exam.subjectNames.slice(0, 4).join(" · ")}</span>
                          </span>
                          <span className="shrink-0 text-xs text-muted">{exam.parts.length > 1 ? `${exam.parts.length} papers` : `${paper?.totalQuestions ?? exam.dailyTestQuestions}Q · ${paper?.durationMinutes ?? exam.dailyTestMinutes} min`}</span>
                        </label>
                        {choice && paper && <div className="ml-3 grid gap-2 border-l-2 border-line py-2 pl-3">
                          {exam.parts.length > 1 ? <fieldset className="grid gap-1">
                            <legend className="mb-1 text-xs font-bold text-ink">Practice paper for {name}</legend>
                            {exam.parts.map(part => <label key={part.code} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
                              <input type="radio" className="accent-brand" name={`paper-${exam.id}`} value={part.code} checked={paper.code === part.code} onChange={() => selectPaper(exam.id, part.code)} />
                              {part.name}
                            </label>)}
                          </fieldset> : <strong className="text-sm text-ink">{paper.name}</strong>}
                          {exam.parts.length > 1 && <p className="text-xs text-muted">{paper.totalQuestions} questions · {paper.durationMinutes} min</p>}
                          {paper.sectionNames.length > 0 && <p className="text-xs leading-relaxed text-muted"><strong>Included sections</strong> · {paper.sectionNames.join(" · ")}</p>}
                        </div>}
                      </div>;
                    })}</div>
                  </details>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === "plan" ? (
          <div className="grid max-h-[46vh] gap-3 overflow-y-auto pr-1">
            {selected.map((item) => {
              const exam = examById.get(item.examId);
              return (
                <div key={item.examId} className="rounded-sm border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[13.5px] text-ink">{exam?.shortName ?? exam?.name ?? "Exam"}</strong>
                    <span className="tp-xs tp-faint">{item.dailyMinutes} min study/day</span>
                  </div>
                  <div className="tp-level-select mt-2">
                    {levels.map((level) => (
                      <button
                        key={level.value}
                        type="button"
                        className="tp-level-btn"
                        data-active={item.level === level.value}
                        onClick={() => setLevel(item.examId, level.value)}
                        title={level.hint}
                      >
                        {level.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {exam && exam.parts.length > 1 ? (
                      <label className="flex items-center gap-1.5 text-xs text-muted">
                        Paper
                        <select
                          aria-label={`Practice paper for ${exam.shortName ?? exam.name}`}
                          className="tp-select"
                          style={{ minHeight: 44, padding: "2px 28px 2px 8px", fontSize: 12, width: "auto", maxWidth: "100%" }}
                          value={item.partCode ?? exam.parts[0]?.code ?? ""}
                          onChange={(event) => selectPaper(item.examId, event.target.value)}
                        >
                          {exam.parts.map((part) => (
                            <option key={part.code} value={part.code}>{part.name} · {part.totalQuestions}Q / {part.totalMarks} marks</option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      Target year
                      <select
                        className="tp-select"
                        style={{ minHeight: 44, padding: "2px 28px 2px 8px", fontSize: 12, width: "auto" }}
                        value={item.targetYear}
                        onChange={(event) => setSelected((current) => current.map((entry) => entry.examId === item.examId ? { ...entry, targetYear: Number(event.target.value) } : entry))}
                      >
                        {Array.from({ length: 7 }, (_, offset) => currentYear + offset + 1).map((year) => <option key={year} value={year}>{year}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {step === "review" ? (
          <div className="grid gap-3">
            <dl className="grid gap-1.5 text-[13px]">
              {[
                ["Name", account.name],
                ["Email", account.email],
                ["Phone", account.phone.trim() || "Not added"],
                ["Date of birth", answerFor("dob")],
                ["Gender", answerFor("gender")],
                ["Location", [profile.district, profile.state].filter(Boolean).join(", ")],
                ["Stage", profile.education],
                ["Language", profile.preferredLanguage],
                ["Exams", answerFor("exams")],
                ["Plan", planSummary() || "Not set"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-line pb-1.5 last:border-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="whitespace-pre-line text-right font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <label className="tp-check">
              <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
              <span>
                I accept the <Link className="tp-link" href="/terms" target="_blank">terms of use</Link> and the{" "}
                <Link className="tp-link" href="/privacy" target="_blank">privacy notice</Link>, and I confirm the details above.
              </span>
            </label>
          </div>
        ) : null}

        {step === "review" && awaitingCode ? <div className="grid gap-2 border-t border-line pt-3">
          <p role="status" className="text-sm text-muted">We sent a code to <strong>{normalizedEmail}</strong>. It expires in 10 minutes.</p>
          <label className="tp-field"><span className="tp-label">Email verification code</span>
            <input className="tp-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
          </label>
          <button type="button" className="tp-text-link justify-self-start" disabled={pending || remaining > 0} onClick={emailCode}>{remaining ? "Resend in " + remaining + "s" : "Resend code"}</button>
        </div> : null}
        {error ? <p id="registration-error" role="alert" className="tp-form-error">{error}</p> : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          {index > 0 ? (
            <button
              type="button"
              className="tp-btn tp-btn-ghost tp-btn-sm"
              onClick={() => goTo(index - 1)}
              disabled={pending || uploading}
            >
              <Icon name="arrow-left" size={15} /> Back
            </button>
          ) : (
            <span aria-hidden="true" />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {step === "phone" || step === "photo" ? (
              <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={skip} disabled={pending || uploading}>
                Skip
              </button>
            ) : null}

            {step === "review" ? (
              <button type="button" className="tp-btn tp-btn-lg" onClick={createAccount} disabled={pending || uploading || !accepted}>
                {!verifyEmail ? (pending ? "Creating account..." : "Create account") : pending ? (awaitingCode ? "Creating account..." : "Sending code...") : (awaitingCode ? "Verify and create account" : "Send verification code")} {pending ? null : <Icon name="check" size={16} />}
              </button>
            ) : (
              <button type="submit" className="tp-btn" disabled={pending || uploading}>
                {step === "intro" ? "Let's start" : step === "plan" ? "Review my answers" : "Continue"} <Icon name="arrow-right" size={16} />
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-[11.5px] text-faint">
          {step === "intro" ? (
            <>Already have an account? <Link className="tp-link" href="/login">Sign in</Link></>
          ) : (
            <>Your progress is saved for 24 hours in this browser.</>
          )}
        </p>
      </form>
    </section>
  );
}
