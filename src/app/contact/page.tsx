import { ContactTopics } from "@/components/platform/ContactTopics";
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
      <header className="contact-cover contact-masthead">
        <div><span className="tp-section-label">Learner support</span><h1 className="tp-editorial-title">Contact TopRank AI</h1>
          <p>Ask about your account, report a question or speak to our team in Kochi.</p>
        </div>
        <div className="contact-inbox"><Icon name="mail" size={27}/><span>Email the team</span>
          <a href={contactEmail()}>{company.email}<Icon name="arrow-right" size={22}/></a>
          <a href="#office" className="tp-text-link">Find our office <Icon name="chevron-down" size={16}/></a>
        </div>
      </header>
      <ContactTopics topics={topics}/>
      <section id="office" className="contact-office" aria-labelledby="office-heading">
        <div><h2 id="office-heading">Our office in Kochi</h2><CompanyDetails />
          <div className="flex flex-wrap gap-5"><Link className="tp-text-link" href="/privacy">Privacy policy</Link><Link className="tp-text-link" href="/terms">Terms and conditions</Link></div>
        </div><OfficeMap/>
      </section>
    </PublicShell>
  );
}
