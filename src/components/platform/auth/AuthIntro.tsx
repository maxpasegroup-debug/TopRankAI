import { Icon } from "../Icon";

export function AuthIntro({ admin = false, mode = "login" }: { admin?: boolean; mode?: "login" | "register" }) {
  const creating = mode === "register";
  return (
    <aside className="tp-auth-intro account-story">
      <div className="account-story-copy">
        <span className="account-story-label"><Icon name={admin ? "shield" : "book"} size={18} />{admin ? "Administration" : creating ? "Your first study plan" : "Your study workspace"}</span>
        <h2>{admin ? "Manage your platform." : creating ? "Make a plan for your exam." : "Pick up where you left off."}</h2>
        <p>{admin ? "Review content, support learners and manage the exam catalogue." : creating ? "Choose the exams you want to sit, your practice level and the time you can give each day." : "Return to your next paper, the questions you saved and the topics you’re working on."}</p>
      </div>
      <div className="account-art" aria-hidden="true"><img data-scroll-art src={"/brand/aspirants/" + (creating ? "eva" : admin ? "study-desk" : "entrance") + ".webp"} width="400" height="320" alt="" /></div>
    </aside>
  );
}
