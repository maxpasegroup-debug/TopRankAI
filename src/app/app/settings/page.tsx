import { InstallButton } from "@/components/platform/AppInstall";
import Link from "next/link";
import { Icon, type IconName } from "@/components/platform/Icon";

const groups: {
  title: string;
  cards: { href: string; title: string; detail: string; icon: IconName }[];
}[] = [
  {
    title: "Account",
    cards: [
      {
        href: "/app/profile",
        title: "Personal details",
        detail: "Update your photo, name and contact details.",
        icon: "user",
      },
      {
        href: "/app/subscriptions",
        title: "Plans & payments",
        detail: "Manage your subscription, credits and receipts.",
        icon: "wallet",
      },
      {
        href: "/app/notifications",
        title: "Notifications",
        detail: "Read your training updates and account alerts.",
        icon: "bell",
      },
    ],
  },
  {
    title: "Help & privacy",
    cards: [
      {
        href: "/app/settings/feedback",
        title: "Feedback & suggestions",
        detail: "Share feedback, report a bug or suggest an idea.",
        icon: "message",
      },
      {
        href: "mailto:hello@toprankai.online",
        title: "Email support",
        detail: "hello@toprankai.online",
        icon: "mail",
      },
      {
        href: "/app/settings/privacy",
        title: "Privacy notice",
        detail: "See how TopRank handles your information.",
        icon: "shield",
      },
    ],
  },
];
export default function Settings() {
  return (
    <div className="studio-stack settings-page">
      <header>
        <h1>Settings &amp; Help</h1>
      </header>
      <InstallButton />
      {groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <div className="settings-grid">
            {group.cards.map((card) => (
              <Link className="settings-card" href={card.href} key={card.href} id={card.href === "/app/settings/feedback" ? "feedback" : undefined}>
                <span className="settings-symbol">
                  <Icon name={card.icon} />
                </span>
                <span>
                  <strong>{card.title}</strong>
                  <small>{card.detail}</small>
                </span>
                <Icon name="chevron-right" size={16} />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
