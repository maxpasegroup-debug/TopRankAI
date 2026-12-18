import {CoachBriefing} from "@/components/platform/app/CoachBriefing";
import { requireAuth } from "@/server/auth/session";
import { redirect } from "next/navigation";
import { getProSubscription } from "@/server/platform/pro";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GoalPicker } from "@/components/platform/app/StudioLayout";
import { MyWorldDashboard } from "@/components/platform/app/MyWorldDashboard";
import { localDateKey } from "@/server/platform/utils";
import { Icon } from "@/components/platform/Icon";
import "./my-world.css";

export const metadata = { title: "My World" };
export default async function Page({ searchParams }: { searchParams: Promise<{ plans?: string }> }) {
  const user = await requireAuth(),
    [book, sub] = await Promise.all([
      getDreamBook(user.id),
      getProSubscription(user.id),
    ]);
  if (!sub && (await searchParams).plans === "required") redirect("/app/subscriptions?view=plans");
  const first = user.name.split(/\s+/)[0],
    tz = book.timezone;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  const greeting =
    hour < 12
      ? "Good morning,"
      : hour < 18
        ? "Good afternoon,"
        : "Good evening,";
  const targetDays = book.active?.date
    ? Math.round(
        (Date.parse(book.active.date) -
          Date.parse(localDateKey(new Date(), tz))) /
          86400000,
      )
    : null;
  return (
    <div className="studio-stack world-dashboard">
      <header className="world-horizon">
        <div>
          <h1>{greeting} <em>{first}!</em></h1>
          <p>{book.active?.title ?? "Choose an exam to start planning your preparation."}</p>
          {book.active && <div className="world-hero-tools">
            <GoalPicker book={book} />
            {targetDays !== null && targetDays >= 0 && (
              <span><Icon name="flag" size={16} />
                {targetDays ? targetDays + (targetDays === 1 ? " day to target" : " days to target") : "Target day"}
              </span>
            )}
          </div>}
        </div>
      </header>
      {sub && book.active?.target && <CoachBriefing userId={user.id}/>}
      <MyWorldDashboard book={book} userId={user.id} paid={!!sub} />
    </div>
  );
}
