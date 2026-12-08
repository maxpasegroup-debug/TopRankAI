import { Icon } from "../Icon";
import { DailyPaperLoop, StudyWeekLoop } from "../StudyMotion";

const stories = {
  login: ["Your study workspace", "Pick up where you left off.", "Return to your next paper, the questions you saved and the topics you’re working on.", "sign-in"],
  register: ["Your first study plan", "Make a plan for your exam.", "Choose your exams, your practice level and the time you can give each day.", "register"],
  recover: ["Account recovery", "Get back to your study plan.", "Enter the email you used to sign up for your workspace.", "recover"],
  reset: ["Account security", "Choose a new password.", "Use your recovery link to update the password for your study account.", "reset"],
  admin: ["Administration", "Manage your platform.", "Review content, support learners and manage the exam catalogue.", "admin"],
} as const;

export function AuthIntro({ admin = false, mode = "login" }: { admin?: boolean; mode?: keyof typeof stories }) {
  const [label, title, description, asset] = stories[admin ? "admin" : mode];
  return <aside className="tp-auth-intro account-story">
    <div className="account-story-copy">
      <span className="account-story-label"><Icon name={admin ? "shield" : "book"} size={18} />{label}</span>
      <h2>{title}</h2><p>{description}</p>
    </div>
    {asset === "sign-in" ? <DailyPaperLoop /> : asset === "register" ? <StudyWeekLoop /> : <div className="account-art" aria-hidden="true">
      <img data-illustration data-scroll-art draggable={false} src={"/brand/editorial/" + asset + ".webp"} width="440" height="300" alt="" />
    </div>}
  </aside>;
}
