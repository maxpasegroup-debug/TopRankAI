import Link from "next/link";
import {
  LegalDocument,
  type PolicySection,
} from "@/components/platform/LegalDocument";
import { company, contactEmail } from "@/shared/company";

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
        verification codes private. You must be at least 15 to create a learner
        account. Contact support if you need help with account access.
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
        errors. Practice questions prepared by EVA go through automated checks. If you spot a mistake, please report it to us.
      </p>
    ),
  },
  {
    id: "wallet",
    title: "Payments, cancellations and refunds",
    content: (
      <>
        <p>
          {company.name} offers monthly and annual training plans and one-time credit
          packs. Checkout shows the total in INR, the number of credits and any
          recurring charge before you authorise payment on Razorpay. A purchase
          marked “demo” is a simulation and collects no money.
        </p>
        <p>
          Annual memberships are billed upfront and credits refresh each month. Subscriptions renew for the number of billing cycles shown at
          checkout. You can cancel future charges in your wallet. Access for a
          paid period continues until its end. One-time packs have no recurring
          charge.
        </p>
        <p>
          If you see a duplicate or incorrect charge, paid credits are missing,
          or you wish to request a refund, email{" "}
          <a
            className="tp-link"
            href={contactEmail("Payment or refund request")}
          >
            {company.email}
          </a>{" "}
          with your registered email and payment ID. We will check the payment
          and reply with the outcome. Approved refunds are returned through
          Razorpay to the original payment method. Your rights under applicable
          law continue to apply.
        </p>
      </>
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
        <Link className="tp-link" href="./privacy">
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

export function TermsContent({ workspace = false }: { workspace?: boolean }) {
  return (
    <LegalDocument
      workspace={workspace}
      title="Terms and conditions"
      introduction="These terms explain how to use the exam directory, your study workspace and the features available through your account."
      sections={sections}
      related={{ href: "./privacy", label: "Read the privacy policy" }}
    />
  );
}
