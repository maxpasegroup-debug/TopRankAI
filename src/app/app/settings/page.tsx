import Link from "next/link";
export default function Settings() {
  return (
    <section className="studio-panel">
      <h1>Settings &amp; Help</h1>
      <p>Manage your account or contact the TopRank team.</p>
      <div className="studio-links">
        <Link href="/app/profile">Personal details</Link>
        <a href="mailto:hello@toprankai.online">hello@toprankai.online</a>
        <Link href="/privacy">Privacy notice</Link>
      </div>
    </section>
  );
}
