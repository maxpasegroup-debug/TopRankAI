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
        href: "mailto:hello@toprankai.online",
        title: "Email support",
        detail: "hello@toprankai.online",
        icon: "mail",
      },
      {
        href: "/account/privacy",
        title: "Privacy notice",
        detail: "See how TopRank handles your information.",
        icon: "shield",
      },
      {
        href: "/account/privacy-requests",
        title: "Data requests",
        detail: "Request access to or deletion of your data.",
        icon: "lock",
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
      {groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <div className="settings-grid">
            {group.cards.map((card) => (
              <Link className="settings-card" href={card.href} key={card.href}>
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
