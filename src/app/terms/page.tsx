import Link from "next/link";
import {
  LegalDocument,
  type PolicySection,
} from "@/components/platform/LegalDocument";
import { company, contactEmail } from "@/shared/company";

export const metadata = {
  title: "Terms and conditions",
  description:
    "Read the terms for using TopRank AI exam guides, practice papers, EVA and the demo wallet.",
};

const sections: PolicySection[] = [
  {
    id: "service",
    title: "Using TopRank AI",
    content: (
      <p>
        {company.name} operates TopRank AI, an independent exam preparation
        service. You can explore exam guides, practise questions, review results
        and track your syllabus. Applications, eligibility decisions and
        admissions are handled by the relevant examination authority.
      </p>
    ),
  },
  {
    id: "account",
    title: "Your account",
    content: (
      <p>
        Give accurate registration details and keep your password and
        verification codes private. Candidates aged 18 or older can register for
        themselves. A younger learner needs verified guardian authorisation
        through a supported registration route. Contact support if you need help
        with account access.
      </p>
    ),
  },
  {
    id: "exam-information",
    title: "Exam information and results",
    content: (
      <p>
        Check dates, eligibility, fees, syllabuses and application instructions
        against the examining authority’s current notice before acting. Practice
        scores and readiness indicators describe work you have completed on
        TopRank AI. They cannot guarantee a rank, seat, job or qualification. To
        flag an error, send the exam name and the question code or page link.
      </p>
    ),
  },
  {
    id: "practice",
    title: "Practice and EVA",
    content: (
      <p>
        The platform calculates objective scores from its answer keys and
        marking rules. EVA and other AI-assisted features can help explain
        topics or suggest what to study next. Their responses can contain
        errors. AI-generated practice questions enter the published question
        bank after administrator review.
      </p>
    ),
  },
  {
    id: "wallet",
    title: "Plans, credits and demo purchases",
    content: (
      <p>
        The wallet shows the plan, credit allowance or top-up you select before
        you confirm. Transactions labelled “demo” simulate a purchase.
        Confirmation updates your in-app balance without charging a card, bank
        account or UPI account. Check your wallet history if you have a question
        about a balance.
      </p>
    ),
  },
  {
    id: "fair-use",
    title: "Fair use",
    content: (
      <p>
        Use your own account and submit your own work. Keep account credentials
        private, use the practice features as intended and respect the question
        bank. Bulk extraction, automated attempts and interference with scoring
        may lead to suspension to protect other learners and the integrity of
        their results.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Changes and questions",
    content: (
      <p>
        The date above identifies this publication. Material changes to the
        terms are reflected in the account policy version. Read our{" "}
        <Link className="tp-link" href="/privacy">
          privacy policy
        </Link>{" "}
        for information about your data. For questions about these terms, email{" "}
        <a className="tp-link" href={contactEmail("Terms and conditions")}>
          {company.email}
        </a>{" "}
        or write to our mailing address below.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms and conditions"
      introduction="These terms explain how to use the exam directory, your study workspace and the features available through your account."
      sections={sections}
      related={{ href: "/privacy", label: "Read the privacy policy" }}
    />
  );
}
