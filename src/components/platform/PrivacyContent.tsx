import Link from "next/link";
import {
  LegalDocument,
  type PolicySection,
} from "@/components/platform/LegalDocument";
import { company, contactEmail } from "@/shared/company";

const makeSections = (workspace: boolean): PolicySection[] => [
  {
    id: "account-data",
    title: "Account and profile",
    content: (
      <>
        <p>
          {company.name} uses your name, email and sign-in credentials to create
          and protect your account. We store a password hash. Depending on how
          you register, you may also provide a phone number, date of birth or
          age band, location, gender, education stage, language or profile
          image. Your profile and exam selections help set up your study
          workspace.
        </p>
        <p>
          We record the country, age band, policy versions and time of account
          consent. Learners can register from age 15. For accounts previously
          linked to a guardian, we keep the authorisation and withdrawal
          records.
        </p>
      </>
    ),
  },
  {
    id: "study-data",
    title: "Practice, progress and credits",
    content: (
      <p>
        We use your exam targets, answers, attempt times, topic progress and
        revision history to build papers, calculate scores and recommend what to
        revise. We keep study goals so you can return to them. If you
        use the wallet, we record your plan, amounts, payment and subscription
        identifiers, refund status, dates and balance so you can track your
        credits.
      </p>
    ),
  },
  {
    id: "technology",
    title: "Cookies and service providers",
    content: (
      <>
        <p>
          Razorpay processes payments on its hosted checkout. We share the
          purchase amount, plan or credit pack and a checkout reference, and
          receive confirmation and refund details. Card details and UPI PINs are
          entered with the payment provider.
        </p>
        <p>
          A session cookie keeps you signed in. A separate preference cookie and
          browser storage remember your Light or Dark theme. Session records,
          notifications and account audit events help us deliver the service,
          investigate problems and protect accounts.
        </p>
        <p>
          During registration, this browser saves your answers and current step
          so you can return for up to 24 hours after your last edit. A protected
          cookie remembers your confirmed password hash. Completing registration
          clears the draft. You can also discard saved answers on the sign-in
          page.
        </p>
        <p>
          Hosting and database providers process information needed to run the
          platform. When email verification or password recovery is enabled,
          Resend delivers the code or reset link to the address you provide.
          When you email support, we use your email address, message and any
          attachments to understand the issue and reply. Please leave passwords,
          verification codes and payment credentials out of support messages.
        </p>
        <p>
          Our office location is shown using Google Maps. When the map loads or
          you open directions, your browser connects to Google to display the
          location or route.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "EVA and AI-assisted study",
    content: (
      <p>
        When an AI feature is enabled, we send OpenAI the context needed
        for that task, such as a question, a topic or a summary of your practice
        performance. Anthropic independently reviews generated exam questions and answer keys.
        For daily quality reviews, EVA sends Anthropic broad study patterns for one
        student at a time, excluding names, contact details, messages, answers and exact scores.
        Platform administrators can see the student’s name, performance summary and suggested
        improvements for up to 30 days. These reviews do not change scores or rankings.
        We record the operation, model, response time and success
        state to monitor reliability and usage. Objective scores are calculated
        from the marking rules. We do not sell personal data.
      </p>
    ),
  },
  {
    id: "retention",
    title: "Retention and sharing",
    content: (
      <p>
        We keep your account and preparation history while your account is
        active so you can resume study. Some records may need to be retained for
        security, dispute resolution or legal obligations. Your individual
        results are private by default. If you enable a sharing feature, the
        information you choose to share becomes available to its intended
        audience.
      </p>
    ),
  },
  {
    id: "requests",
    title: "Your choices and privacy requests",
    content: (
      <>
        <p>
          You can request access to your data, correction of inaccurate details,
          deletion, or help with a privacy concern. Email the support address below with your request. You can manage or
          withdraw account consent from{" "}
          <Link
            className="tp-link"
            href={workspace ? "/app/settings/consent" : "/account/consent"}
          >
            your consent settings
          </Link>
          . Withdrawal ends access to features that depend on that consent.
        </p>
        <p>
          For privacy requests and grievances, email{" "}
          <a
            className="tp-link"
            href={contactEmail("Privacy request or grievance")}
          >
            {company.email}
          </a>{" "}
          or write to the mailing address below. Identify the account, describe
          the change or response you need, and include any earlier request
          reference. We may need to verify your identity or guardian authority
          before sharing or changing account information.
        </p>
      </>
    ),
  },
];

export function PrivacyContent({ workspace = false }: { workspace?: boolean }) {
  return (
    <LegalDocument
      workspace={workspace}
      title="Privacy policy"
      introduction="Learn what information we use when you prepare for an exam, who processes it and how to reach us about your data."
      sections={makeSections(workspace)}
      related={{ href: "./terms", label: "Read the terms and conditions" }}
    />
  );
}
