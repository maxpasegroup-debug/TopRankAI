"use client";
import { includedPapers, validPaperCount } from "@/shared/daily-workload";
import { PaperCountInput } from "../app/PaperCountInput";
import { earliestExamDate, targetDateHint } from "@/shared/exam-target-date";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { z } from "zod";
import { Icon } from "@/components/platform/Icon";
import { PasswordInput } from "@/components/platform/auth/PasswordInput";
import { EvaCompanion } from "@/components/eva/eva-companion";
import { toast } from "@/components/platform/AppToaster";
import { ImageDropzone } from "@/components/platform/ImageDropzone";
import { latestEligibleBirthDate } from "@/shared/account-policy";
import { registerCandidate, requestRegistrationCode, saveRegistrationPassword } from "@/server/actions/auth";
import { clearRegistrationDraft, readRegistrationDraft, writeRegistrationDraft } from "./registration-draft";
import { educationStages, indianStates, languages } from "@/shared/india";
import { districtsFor } from "@/shared/india-districts";

import { choiceMessage, requiredPapers, selectedPapers, validPaperCodes, type StudyExam as RegistrationExam, type StudyGroup as Group } from "@/shared/paper-choices";
import { PaperChoices } from "../PaperChoices";
import { StudioSelect } from "../app/StudioSelect";
import { phoneCountries, internationalPhone, restorePhone } from "@/shared/registration-phone";
import { gmailCorrection, gmailTypoMessage } from "@/shared/verification-email";
import type { CountryCode } from "libphonenumber-js/min";

type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXTREME";
type Selected = { examId: string; partCode?: string; partCodes?: string[]; level: Level; targetDate?: string; targetYear: number; dailyMinutes: number; papers?: number };

const levels: { value: Level; label: string; minutes: number; hint: string }[] = [
  { value: "BEGINNER", label: "Beginner", minutes: 30, hint: "Build your foundation" },
  { value: "INTERMEDIATE", label: "Intermediate", minutes: 45, hint: "Apply familiar concepts" },
  { value: "ADVANCED", label: "Advanced", minutes: 90, hint: "Solve multi-step questions" },
  { value: "EXTREME", label: "Extreme", minutes: 120, hint: "Tackle complex problems" },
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
type AnswerStep = Exclude<Step, "intro" | "review">;

const fieldSteps = new Map<string, AnswerStep>([
  ["name", "name"], ["email", "email"], ["password", "password"], ["phone", "phone"],
  ["dateOfBirth", "dob"], ["gender", "gender"], ["state", "state"], ["city", "district"],
  ["education", "education"], ["preferredLanguage", "language"], ["avatarUrl", "photo"],
  ["exams", "exams"], ["examGoals", "exams"], ["guideChoices", "plan"],
]);

const reviewDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

const prompts: Record<Step, { question: string; detail: string }> = {
  intro: {
    question: "Let's get to know you.",
    detail: "About two minutes of questions. Everything you tell me shapes your workspace, and nothing is shared with other candidates.",
  },
  name: { question: "What should I call you?", detail: "Your full name, as you want it to appear on your account." },
  email: { question: "Where can I reach you?", detail: "Your sign-in email and where account notices go. I will not send marketing." },
  password: { question: "Choose a password.", detail: "At least 8 characters. Only you will know it." },
  phone: { question: "What is your mobile number?", detail: "Optional. Used only if support needs to reach you." },
  dob: { question: "When were you born?", detail: "You can create an account from your 15th birthday." },
  gender: { question: "How do you identify?", detail: "Optional. It is only used in anonymised statistics." },
  state: { question: "Which state or union territory are you in?", detail: "Used to pick your district next, and to show local exam dates." },
  district: { question: "Which district?", detail: "The list follows the state you chose." },
  education: { question: "What are you studying right now?", detail: "This sets the baseline difficulty of your first papers." },
  language: { question: "Which language do you prefer?", detail: "Your interface stays in English for now; this records your preference." },
  photo: { question: "Add a profile picture?", detail: "Optional. A clear square photo works best. You can add one later." },
  exams: { question: "Which exams are you preparing for?", detail: "Choose any exams to follow. Exams with daily practice also let you set a paper plan." },
  plan: { question: "How hard should each exam push you?", detail: "Set your pace for each exam. You’ll get 10 credits when you register, enough for one full paper." },
  review: { question: "Does this look right?", detail: "Check your details and accept the terms. We will email a verification code before creating your account." },
};

type SavedCredential = {id: string; email: string};
export function RegisterConversation({ groups, currentYear, initialExam, verifyEmail, savedCredential, inviteCode }: { inviteCode?: string; verifyEmail: boolean; groups: Group[]; currentYear: number; initialExam?: RegistrationExam; savedCredential: SavedCredential | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [index, setIndex] = useState(0);
  const [acceptedInvite, setAcceptedInvite] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>("IN");
  const [examSearch, setExamSearch] = useState("");
  const [account, setAccount] = useState({ name: "", email: "", password: "", confirm: "", phone: "" });
  const [verification, setVerification] = useState<{email:string;challenge:string;expiresAt:number} | null>(null);
  const [credential, setCredential] = useState<SavedCredential | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const completed = useRef(false);
  const [editing, setEditing] = useState(false);
  const planToFocus = useRef<string | null>(null);
  const [code, setCode] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const normalizedEmail = account.email.trim().toLowerCase();
  const correctedEmail = gmailCorrection(account.email);
  const awaitingCode = !correctedEmail && verification?.email === normalizedEmail;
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
  const [selected, setSelected] = useState<Selected[]>(initialExam ? [{ examId: initialExam.id, partCodes: requiredPapers(initialExam.code, initialExam.parts), level: "INTERMEDIATE", targetYear: 0, dailyMinutes: 45 }] : []);
  const [accepted, setAccepted] = useState(false);

  const step = stepOrder[index];
  const phase = index < stepOrder.indexOf("dob") ? 0 : index < stepOrder.indexOf("exams") ? 1 : 2;
  const answerArea = useRef<HTMLFormElement>(null);

  const maxDob = latestEligibleBirthDate();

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
      const phone = restorePhone(draft.phone, draft.phoneCountry);
      setPhoneCountry(phone.country);
      setAccount({name:draft.name,email:draft.email,phone:phone.number,password:"",confirm:""});
      setProfile(draft.profile);
      const minimum = earliestExamDate();
      const choices = draft.selected.filter(item => examById.has(item.examId)).map(item =>
        item.targetDate && item.targetDate < minimum ? {...item, targetDate:undefined} : item);
      setSelected(choices);
      setAccepted(draft.accepted);
      setCredential(resumed);
      setVerification(draft.verification && draft.verification.expiresAt > Date.now() ? draft.verification : null);
      setResendAt(draft.resendAt);
      let resumeStep = draft.step;
      setEditing(draft.editing ?? Boolean(resumeStep === "phone" && draft.verification && draft.accepted));
      if (resumeStep === "review" && !choices.length) resumeStep = "exams";
      if (resumeStep === "review" && choices.some(item => !item.targetDate)) resumeStep = "plan";
      setIndex(Math.max(0, stepOrder.findIndex(item => item === resumeStep)));
    }
    setDraftReady(true);
    // Read once on entry. Server actions can refresh the surrounding page in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftReady || completed.current || step === "intro" && !account.name && !account.email) return;
    writeRegistrationDraft({
      touched: Date.now(), step, editing, name:account.name, email:account.email, phone:account.phone, phoneCountry,
      profile, selected, accepted, credentialId: credential?.id ?? null, verification, resendAt,
    });
  }, [draftReady, step, editing, account.name, account.email, account.phone, phoneCountry, profile, selected, accepted, credential, verification, resendAt]);

  useEffect(() => {
    if (!verification) return;
    const expires = window.setTimeout(() => { setVerification(null); setCode(""); }, Math.max(0, verification.expiresAt - Date.now()));
    return () => window.clearTimeout(expires);
  }, [verification]);

  useEffect(() => {
    const plan = step === "plan" && planToFocus.current ? document.getElementById("signup-plan-" + planToFocus.current) : null;
    planToFocus.current = null;
    const heading = document.getElementById("registration-question");
    const first = (plan ?? answerArea.current)?.querySelector<HTMLElement>("summary, input:not([type=hidden]), select, textarea");
    (step === "review" ? heading : first ?? heading)?.focus({ preventScroll: true });
    if (step !== "intro") (plan ?? heading)?.scrollIntoView({ block: "nearest" });
  }, [step]);

  useEffect(() => {
    if (error) document.getElementById("registration-error")?.scrollIntoView({ block: "center" });
  }, [error, step]);

  useEffect(() => {
    if (step === "review" && awaitingCode && !pending && !error) {
      const input = answerArea.current?.querySelector<HTMLInputElement>("[autocomplete=one-time-code]");
      input?.scrollIntoView({ block: "center" });
    }
  }, [step, awaitingCode, pending, error]);

  function update<K extends keyof typeof profile>(key: K, value: (typeof profile)[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function updateEmail(email: string) {
    if (email.trim().toLowerCase() !== normalizedEmail) {
      setCredential(null);
      setVerification(null);
      setCode("");
      setResendAt(0);
      setRemaining(0);
    }
    setAccount(current => ({ ...current, email }));
    setError("");
  }

  function toggleExam(exam: RegistrationExam) {
    setSelected((current) => {
      if (current.some((item) => item.examId === exam.id)) return current.filter((item) => item.examId !== exam.id);
      return [...current, { examId: exam.id, partCodes: requiredPapers(exam.code, exam.parts), level: "INTERMEDIATE", targetYear: 0, dailyMinutes: 45 }];
    });
  }

  function setLevel(examId: string, level: Level) {
    const minutes = levels.find((item) => item.value === level)?.minutes ?? 45;
    setSelected((current) => current.map((item) => (item.examId === examId ? { ...item, level, dailyMinutes: minutes } : item)));
  }

  function selectPapers(examId: string, partCodes: string[]) {
    setSelected(current => current.map(item => item.examId === examId ? { ...item, partCodes } : item));
  }

  function problem(step: Step): string | null {
    if (step === "name" && (account.name.trim().length < 2 || account.name.trim().length > 120)) return "Enter your name using 2 to 120 characters.";
    if (step === "email" && !z.email().max(254).safeParse(normalizedEmail).success) return "That email does not look complete. Check it and try again.";
    if (step === "email" && correctedEmail) return gmailTypoMessage;
    if (step === "password" && !credential && !account.password) return "Enter your password to continue. Your other answers are saved.";
    if (step === "password" && !credential && account.password.length < 8) return "Use at least 8 characters for your password.";
    if (step === "password" && !credential && new TextEncoder().encode(account.password).length > 72) return "Use a shorter password (72 bytes or fewer).";
    if (step === "password" && account.password !== account.confirm) return "The two passwords do not match.";
    if (step === "phone" && internationalPhone(account.phone, phoneCountry) === undefined)
      return "Enter a valid number for the selected country, or skip this step.";
    if (step === "dob" && !z.iso.date().safeParse(profile.dateOfBirth).success) return "Choose a valid date of birth.";
    if (step === "dob" && profile.dateOfBirth > maxDob) return "You must be at least 15 years old.";
    if (step === "dob" && profile.dateOfBirth <= latestEligibleBirthDate(101)) return "Check the year in your date of birth.";
    if (step === "gender" && !genders.some(item => item.value === profile.gender)) return "Choose a gender or select Prefer not to say.";
    if (step === "state" && !indianStates.some(state => state === profile.state)) return "Choose your state or union territory.";
    if (step === "district" && !districts.includes(profile.district)) return "Choose your district.";
    if (step === "education" && !educationStages.some(stage => stage === profile.education)) return "Choose your education stage.";
    if (step === "language" && !languages.some(language => language === profile.preferredLanguage)) return "Choose your preferred language.";
    if (step === "photo" && profile.avatarUrl && !profile.avatarUrl.startsWith(window.location.origin + "/api/media/avatars/")) return "Remove this photo or upload it again.";
    if (step === "exams" && !selected.length) return "Choose at least one exam.";
    if (step === "plan" && selected.some(e => !validPaperCount(e.papers ?? includedPapers(e.level)))) return "Choose a positive whole number of daily papers for each exam.";
    if (step === "plan" && selected.some(e => !Number.isInteger(e.dailyMinutes) || e.dailyMinutes < 15 || e.dailyMinutes > 1440)) return "Choose 15 to 1,440 whole minutes of revision per day.";
    if (step === "plan" && selected.some(e => !e.targetDate || e.targetDate < earliestExamDate())) return targetDateHint;
    if (step === "plan" && selected.some(e => !z.iso.date().safeParse(e.targetDate).success || Number(e.targetDate?.slice(0,4)) > currentYear + 8)) return "Choose a valid exam date within eight years.";
    if (step === "exams" || step === "plan") {
      for (const choice of selected) {
        const exam = examById.get(choice.examId);
        if (exam && !validPaperCodes(exam.code, exam.parts, choice))
          return `${exam.shortName ?? exam.name} · ${choiceMessage(exam.code)}`;
      }
    }
    if (step === "review" && !accepted) return "Accept the terms and privacy notice to create the account.";
    return null;
  }

  function goTo(next: number) {
    setError("");
    setIndex(Math.max(0, Math.min(stepOrder.length - 1, next)));
  }

  function editAnswer(target: AnswerStep, message = "", examId?: string) {
    if (target === "password") setCredential(null);
    if (target === "exams") setExamSearch("");
    planToFocus.current = examId ?? null;
    setEditing(true);
    goTo(stepOrder.indexOf(target));
    setError(message);
  }

  function finishAnswer() {
    goTo(editing ? stepOrder.indexOf("review") : index + 1);
    setEditing(false);
  }

  function next() {
    if (step === "email" && correctedEmail) return;
    const issue = problem(step);
    if (issue) {
      setError(issue);
      return;
    }
    if (editing && step === "email" && verifyEmail && !credential) {
      editAnswer("password", "Enter your password again for this address. Your other answers are saved.");
      return;
    }
    if (editing && step === "state" && !districts.includes(profile.district)) {
      editAnswer("district");
      return;
    }
    if (editing && step === "exams" && problem("plan")) {
      editAnswer("plan", "", selected.find(item => !item.targetDate)?.examId);
      return;
    }
    if (step === "password" && verifyEmail && !credential) {
      startTransition(async () => {
        try {
          const result = await saveRegistrationPassword(normalizedEmail, account.password);
          if (!result.ok) { setError(result.message); return; }
          setCredential(result.saved);
          setAccount(current => ({...current, password:"", confirm:""}));
          finishAnswer();
        } catch { setError("Could not save your password. Check your connection and try again."); }
      });
      return;
    }
    finishAnswer();
  }

  function skip() {
    if (step === "phone") {
      setAccount(current => ({ ...current, phone: "" }));
      finishAnswer();
      return;
    }
    if (step === "photo") update("avatarUrl", "");
    finishAnswer();
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (step === "review") {
      createAccount();
      return;
    }
    next();
  }

  function validateReview() {
    for (const target of stepOrder) {
      if (target === "intro") continue;
      const issue = problem(target);
      if (!issue) continue;
      if (target === "review") setError(issue);
      else editAnswer(target, issue);
      return false;
    }
    return true;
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

  function createAccount(resend = false) {
    if (pending || uploading || !validateReview()) return;
    if (verifyEmail && (resend || !awaitingCode || !verification)) { emailCode(); return; }
    if (verifyEmail && !/^[0-9]{6}$/.test(code)) { setError("Enter the six-digit code from your email."); return; }
    const toastId = toast.loading("Creating your account…");
    startTransition(async () => {
      try {
        const result = await registerCandidate({
          name: account.name.trim(),
          email: account.email.trim().toLowerCase(),
          ...(credential ? {} : {password: account.password}),
          phone: internationalPhone(account.phone, phoneCountry),
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          state: profile.state,
          city: profile.district,
          education: profile.education,
          preferredLanguage: profile.preferredLanguage,
          avatarUrl: profile.avatarUrl.trim(),
          invitationCode: acceptedInvite === inviteCode ? inviteCode : undefined,
          termsAccepted: true,
          privacyAccepted: true,
          guideChoices: selected.flatMap(item => { const exam=examById.get(item.examId); return exam?.guideOnly ? [{code:exam.code,partCodes:item.partCodes,level:item.level,year:item.targetYear,targetDate:item.targetDate,papers:item.papers ?? includedPapers(item.level),dailyMinutes:item.dailyMinutes}] : []; }),
          examGoals: selected.flatMap(item => { const exam = examById.get(item.examId); return exam?.guideOnly ? [exam.code] : []; }),
          exams: selected.filter(item => !examById.get(item.examId)?.guideOnly).map((item) => ({
            examId: item.examId,
            partCodes: item.partCodes, partCode: item.partCode,
            level: item.level,
            targetDate: item.targetDate, targetYear: item.targetYear,
            dailyMinutes: item.dailyMinutes,
            papers: item.papers ?? includedPapers(item.level),
          })),
        }, verifyEmail && verification ? { challenge: verification.challenge, code } : undefined, credential?.id);
        if (!result.ok) {
          const [field, itemIndex] = result.field?.split(".") ?? [];
          const target = field === "exams" && itemIndex ? "plan" : fieldSteps.get(field);
          if (target) editAnswer(target, result.message);
          else setError(result.message);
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

  const reviewFields: [AnswerStep, string, string][] = step !== "review" ? [] : [
    ["name", "Name", account.name],
    ["email", "Email", normalizedEmail],
    ["password", "Password", credential || account.password ? "••••••••" : "Enter again"],
    ["phone", "Phone", internationalPhone(account.phone, phoneCountry) ?? account.phone],
    ["dob", "Date of birth", z.iso.date().safeParse(profile.dateOfBirth).success ? reviewDate.format(new Date(profile.dateOfBirth)) : ""],
    ["gender", "Gender", genders.find(item => item.value === profile.gender)?.label ?? ""],
    ["state", "State", profile.state],
    ["district", "District", profile.district],
    ["education", "Education", profile.education],
    ["language", "Language", profile.preferredLanguage],
    ["photo", "Photo", profile.avatarUrl ? "Uploaded" : ""],
  ];

  function editButton(target: AnswerStep, label: string, examId?: string) {
    return <button type="button" className="tp-btn tp-btn-soft tp-btn-sm shrink-0"
      aria-label={`Edit ${label}`} disabled={pending} onClick={() => editAnswer(target, "", examId)}>
      <Icon name="edit" size={14} /> Edit
    </button>;
  }

  const query = examSearch.trim().toLowerCase();
  const matchingGroups = groups.map(group => ({ ...group, exams: group.exams.filter(exam =>
    [exam.name, exam.shortName, exam.code.replace(/_/g, " "), group.name].join(" ").toLowerCase().includes(query)) }))
    .filter(group => group.exams.length > 0);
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

      <form ref={answerArea} noValidate aria-busy={pending || uploading} aria-describedby={error ? "registration-error" : undefined} onChange={() => setError("")} className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-4 sm:px-5" onSubmit={submit}>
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
              onChange={(event) => updateEmail(event.target.value)}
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
          <div className="signup-phone">
            <label className="tp-field"><span id="registration-country-label" className="tp-label">Country code</span>
              <select className="tp-select" aria-labelledby="registration-country-label" value={phoneCountry} onChange={event => setPhoneCountry(event.target.value as CountryCode)}>
                {phoneCountries.map(({code, dial, name}) => <option key={code} value={code}>{dial} · {name}</option>)}
              </select>
            </label>
            <label className="tp-field"><span className="tp-label">Mobile number (optional)</span>
              <input className="tp-input" type="tel" value={account.phone} autoComplete="tel-national" placeholder={phoneCountry === "IN" ? "98765 43210" : "Phone number"}
                onChange={event => {
                  const phone = restorePhone(event.target.value, phoneCountry);
                  setPhoneCountry(phone.country);
                  setAccount({ ...account, phone: phone.number });
                }} />
            </label>
          </div>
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
                  finishAnswer();
                }}
              >
                {gender.label}
              </button>
            ))}
          </div>
        ) : null}

        {step === "state" ? (
          <label className="tp-field"><span id="registration-state-label" className="tp-label">State or union territory</span>
            <select className="tp-select" aria-labelledby="registration-state-label" autoComplete="address-level1" aria-required="true" aria-invalid={Boolean(error)} value={profile.state} onChange={event => {
              const state = event.target.value;
              setProfile(current => ({...current, state, district: state === current.state ? current.district : ""}));
            }}>
              <option value="" disabled>Choose your state or union territory</option>
              {indianStates.map(state => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
        ) : null}

        {step === "district" ? (
          <label className="tp-field"><span id="registration-district-label" className="tp-label">District</span>
            <select className="tp-select" aria-labelledby="registration-district-label" autoComplete="address-level2" aria-required="true" aria-invalid={Boolean(error)} value={profile.district} onChange={event => update("district", event.target.value)}>
              <option value="" disabled>Choose your district</option>
              {districts.map(district => <option key={district} value={district}>{district}</option>)}
            </select>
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
                  finishAnswer();
                }}
              >
                {stage}
              </button>
            ))}
          </div>
        ) : null}

        {step === "language" ? (
          <StudioSelect label="Preferred language" value={profile.preferredLanguage} searchable options={languages.map(value => ({value, label: value}))} onChange={value => update("preferredLanguage", value)} />
        ) : null}

        {step === "photo" ? (
          <ImageDropzone value={profile.avatarUrl} onChange={(url) => update("avatarUrl", url)} onBusyChange={setUploading} />
        ) : null}

        {step === "exams" ? (
          <div className="grid gap-3">
            <label className="tp-field"><span className="tp-label">Find an exam</span>
              <input className="tp-input" type="search" placeholder="Exam name or category" value={examSearch} onChange={event => setExamSearch(event.target.value)}/>
            </label>
            <p className="text-sm text-muted" role="status">{examById.size} exams available · {selected.length} selected</p>
            <div className="signup-exam-list grid gap-2 p-1">
              {!matchingGroups.length && <p role="status" className="text-sm text-muted">No matching exams. Try another name or abbreviation.</p>}
              {matchingGroups.map(group => {
                const visible = group.exams;
                const chosen = group.exams.filter(exam => selected.some(item => item.examId === exam.id));
                return (
                  <details key={group.slug + Boolean(query)} open={query ? true : undefined} className="group rounded-sm border border-line">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm text-ink [&::-webkit-details-marker]:hidden">
                      <span className="grid gap-0.5">
                        <strong>{group.name}</strong>
                        <span className="text-xs text-muted">{chosen.length ? chosen.map(exam => exam.shortName ?? exam.name).join(", ") : `${group.exams.length} exam${group.exams.length === 1 ? "" : "s"}`}</span>
                      </span>
                      <span aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"><Icon name="chevron-down" size={17}/></span>
                    </summary>
                    <div className="grid gap-2 px-3 pb-3">{visible.map(exam => {
                      const choice = selected.find(item => item.examId === exam.id);
                      const name = exam.shortName ?? exam.name;

                      return <div key={exam.id}>
                        <label className="tp-exam-option" data-selected={Boolean(choice)}>
                          <input type="checkbox" aria-label={name} checked={Boolean(choice)} onChange={() => toggleExam(exam)} />
                          <span className="tp-grow min-w-0">
                            <strong className="block text-sm text-ink">{name}</strong>
                            <span className="block text-xs text-muted">{exam.subjectNames.slice(0, 4).join(" · ")}</span>
                          </span>
                          <span className="signup-exam-kind">{exam.guideOnly && !exam.parts.length ? "Exam goal" : "Daily practice"}</span>
                        </label>
                        {choice && <PaperChoices exam={exam} codes={selectedPapers(exam.code, exam.parts, choice).map(paper => paper.code)}
                          onChange={codes => selectPapers(exam.id, codes)}/>}
                      </div>;
                    })}</div>
                  </details>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === "plan" ? (
          <div className="signup-plan-list grid gap-3">
            {selected.map((item) => {
              const exam = examById.get(item.examId);
              if (!exam) return null;
              return (
                <div key={item.examId} id={`signup-plan-${item.examId}`} className="scroll-mt-24 rounded-sm border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[13.5px] text-ink">{exam?.shortName ?? exam?.name ?? "Exam"}</strong>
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
                    {!!exam.parts.length && <div className="w-full"><PaperChoices exam={exam} codes={selectedPapers(exam.code, exam.parts, item).map(paper => paper.code)}
                      onChange={codes => selectPapers(exam.id, codes)}/></div>}
                    <label className="exam-target-year">
                      <span>Papers per day</span>
                      <PaperCountInput value={item.papers ?? includedPapers(item.level)} onChange={papers =>
                        setSelected(current => current.map(entry => entry.examId === item.examId ? {...entry, papers} : entry))} />
                      <small>Suggested for this level: {includedPapers(item.level)}.</small>
                    </label>
                    <label className="exam-target-year">
                      <span>Daily revision (minutes)</span>
                      <input type="number" inputMode="numeric" className="tp-input" min={15} max={1440} step={1} required
                        value={item.dailyMinutes || ""} onChange={event => {
                          const dailyMinutes = Number(event.target.value);
                          setSelected(current => current.map(entry => entry.examId === item.examId ? { ...entry, dailyMinutes } : entry));
                        }} />
                    </label>
                    <label className="exam-target-year"><span>Target exam date</span><input type="date" required aria-describedby={`target-help-${item.examId}`} min={earliestExamDate()} max={`${currentYear+8}-12-31`} value={item.targetDate || ""} onChange={event => {
                      const date = event.target.value;
                      setSelected(current => current.map(entry => entry.examId === item.examId ? {...entry, targetDate:date, targetYear:date ? Number(date.slice(0,4)) : entry.targetYear} : entry));
                    }} /><small id={`target-help-${item.examId}`}>{targetDateHint}</small></label>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {step === "review" ? (
          <div className="grid gap-3">
            <ul className="signup-review grid gap-x-5 text-[13px] sm:grid-cols-2">
              {reviewFields.map(([target, label, value]) => (
                <li key={target} className="flex min-w-0 items-center justify-between gap-3 border-b border-line py-2">
                  <div className="min-w-0">
                    <span className="block text-xs text-muted">{label}</span>
                    <strong className="text-ink [overflow-wrap:anywhere]">{value || "Not added"}</strong>
                  </div>
                  {editButton(target, label.toLowerCase())}
                </li>
              ))}
            </ul>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">Your exams</h2>
                {editButton("exams", "exams")}
              </div>
              {selected.map(item => {
                const exam = examById.get(item.examId);
                if (!exam) return null;
                const papers = selectedPapers(exam.code, exam.parts, item);
                const level = levels.find(entry => entry.value === item.level)?.label ?? item.level;
                return (
                  <section key={item.examId} className="grid gap-2 rounded-sm border border-line p-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-ink">{exam.shortName ?? exam.name}</h3>
                      {editButton("plan", "plan for " + (exam.shortName ?? exam.name), item.examId)}
                    </div>
                    <dl className="grid gap-2">
                      <div className="flex flex-wrap justify-between gap-x-3">
                        <dt className="text-muted">Target date</dt>
                        <dd className="font-semibold text-ink">{item.targetDate && <time dateTime={item.targetDate}>{reviewDate.format(new Date(item.targetDate))}</time>}</dd>
                      </div>
                      {papers.length > 0 && <div className="flex justify-between gap-3">
                        <dt className="text-muted">Papers</dt>
                        <dd className="text-right">{papers.map(paper => paper.name).join(", ")}</dd>
                      </div>}
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Study plan</dt>
                        <dd className="text-right">{level} · {item.dailyMinutes} min/day</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Papers per day</dt>
                        <dd>{item.papers ?? includedPapers(item.level)}</dd>
                      </div>
                    </dl>
                  </section>
                );
              })}
            </div>
            {inviteCode && <label className="tp-check">
              <input type="checkbox" checked={acceptedInvite === inviteCode} onChange={event => setAcceptedInvite(event.target.checked ? inviteCode : null)} />
              <span>Count my signup toward the friend who shared this invitation.</span>
            </label>}
            <label className="tp-check">
              <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
              <span>
                I accept the <Link className="tp-link" href="/terms" target="_blank">terms of use</Link> and the{" "}
                <Link className="tp-link" href="/privacy" target="_blank">privacy notice</Link>, and I confirm the details above.
              </span>
            </label>
          </div>
        ) : null}

        {(step === "email" || step === "review") && correctedEmail ? <div className="grid gap-2">
          <p role="alert" className="tp-form-error">{gmailTypoMessage}</p>
          <button type="button" className="tp-btn tp-btn-soft justify-self-start" disabled={pending}
            onClick={() => {
              updateEmail(correctedEmail);
              if (step === "review" && verifyEmail) {
                editAnswer("password", "Please enter your password again for the corrected email. Your other answers are saved.");
              }
            }}>Use @gmail.com</button>
        </div> : null}
        {step === "review" && awaitingCode ? <div className="grid gap-2 border-t border-line pt-3">
          <p role="status" className="text-sm text-muted">We sent a code to <strong>{normalizedEmail}</strong>. It expires in 10 minutes.</p>
          <label className="tp-field"><span className="tp-label">Email verification code</span>
            <input className="tp-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
          </label>
          <button type="button" className="tp-text-link justify-self-start" disabled={pending || remaining > 0} onClick={() => createAccount(true)}>{remaining ? "Resend in " + remaining + "s" : "Resend code"}</button>
        </div> : null}
        {error ? <p id="registration-error" role="alert" className="tp-form-error">{error}</p> : null}
        <div className="signup-actions mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          {index > 0 && !editing ? (
            <button
              type="button"
              className="tp-btn tp-btn-ghost tp-btn-sm"
              onClick={() => goTo(index - 1)}
              disabled={pending || uploading}
            >
              <Icon name="arrow-left" size={15} /> Back
            </button>
          ) : null}

          <div className={step === "intro" ? "grid w-full" : "flex flex-wrap items-center gap-2"}>
            {step === "phone" || step === "photo" ? (
              <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={skip} disabled={pending || uploading}>
                Skip
              </button>
            ) : null}

            {step === "review" ? (
              <button type="submit" className="tp-btn tp-btn-lg" disabled={pending || uploading || !!correctedEmail}>
                {!verifyEmail ? (pending ? "Creating account..." : "Create account") : pending ? (awaitingCode ? "Creating account..." : "Sending code...") : (awaitingCode ? "Verify and create account" : "Send verification code")} {pending ? null : <Icon name="check" size={16} />}
              </button>
            ) : (
              <button type="submit" className="tp-btn" disabled={pending || uploading || (step === "email" && !!correctedEmail)}>
                {step === "intro" ? "Let's start" : editing ? "Save and review" : step === "plan" ? "Review my answers" : "Continue"} <Icon name="arrow-right" size={16} />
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
