import { OfficeMap } from "@/components/platform/OfficeMap";
import Link from "next/link";
import { CompanyDetails } from "@/components/platform/CompanyDetails";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { company, contactEmail } from "@/shared/company";

export const metadata = {
  title: "Contact and support",
  description:
    "Email TopRank AI for learner support, exam corrections or privacy requests, or find our company mailing address.",
};

const topics: {
  icon: IconName;
  title: string;
  description: string;
  action: string;
}[] = [
  {
    icon: "user",
    title: "Account and study support",
    description:
      "Tell us which screen you were on, which exam you chose and what you expected to happen. Use the email linked to your account when you can.",
    action: "Email learner support",
  },
  {
    icon: "book",
    title: "Exam or question correction",
    description:
      "Include the exam name, a page link or question code, and the detail you think needs correcting. An official notice helps us check it.",
    action: "Send a correction",
  },
  {
    icon: "shield",
    title: "Privacy and grievances",
    description:
      "Tell us if you want to access, correct or delete data, withdraw consent, or raise a concern about how we handled a request.",
    action: "Email about privacy",
  },
];

export default function ContactPage() {
  return (
    <PublicShell className="tp-contact-page">
      <header className="contact-cover"><div>
        <span className="tp-section-label">Learner support</span><h1 className="tp-editorial-title">Contact TopRank AI</h1>
        <p>Need a hand with your account, an exam question or your study plan? Write to our team in Kochi.</p>
        <a href={contactEmail()} className="tp-btn"><Icon name="mail" size={18}/>{company.email}</a>
        <address><Icon name="map-pin" size={19}/><span>{company.mailingAddress[0]}<br/>{company.mailingAddress.slice(1).join(", ")}</span></address>
      </div><OfficeMap /></header>
      <div className="grid items-start gap-12 px-[var(--page-gutter)] py-10 md:grid-cols-[minmax(0,1.4fr)_minmax(240px,.8fr)] md:gap-16 md:py-14">
        <section aria-label="Contact by topic">
          {topics.map((topic) => (
            <section
              className="support-topic grid grid-cols-[32px_1fr] gap-4 border-t border-line py-6"
              key={topic.title}
            >
              <Icon className="mt-1 text-brand" name={topic.icon} size={25} />
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  {topic.title}
                </h2>
                <p className="mt-2 max-w-[56ch] text-sm leading-7 text-muted">
                  {topic.description}
                </p>
                <a
                  className="tp-text-link mt-4"
                  href={contactEmail(topic.title)}
                >
                  {topic.action}
                  <Icon name="arrow-right" size={16} />
                </a>
              </div>
            </section>
          ))}
        </section>
        <div className="grid gap-5">
          <CompanyDetails />
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link className="tp-text-link" href="/privacy">
              Privacy policy
            </Link>
            <Link className="tp-text-link" href="/terms">
              Terms and conditions
            </Link>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
