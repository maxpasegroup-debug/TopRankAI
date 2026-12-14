import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { LearnerFeedback } from "@/components/platform/app/LearnerFeedback";
import { candidateRoles } from "@/server/auth/roles";
import { requireRole } from "@/server/auth/session";
import { feedbackHistory } from "@/server/platform/feedback-history";
import "./feedback.css";

export const metadata = { title: "Feedback & suggestions" };

export default async function FeedbackPage() {
  const user = await requireRole(candidateRoles);
  return <div className="feedback-page">
    <Link className="feedback-back" href="/app/settings"><Icon name="arrow-left" size={16} /> Settings &amp; Help</Link>
    <h1>Feedback &amp; suggestions</h1>
    <LearnerFeedback initial={await feedbackHistory(user.id)} />
  </div>;
}
