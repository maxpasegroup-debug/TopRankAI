import { requireAuth } from "@/server/auth/session";
import { getProSubscription } from "@/server/platform/pro";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GoalPicker, StudioHero } from "@/components/platform/app/StudioLayout";
import { MyWorldDashboard } from "@/components/platform/app/MyWorldDashboard";
import { localDateKey } from "@/server/platform/utils";
import { IntroTraining } from "@/components/platform/app/IntroTraining";
export const metadata = { title: "My World" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ plans?: string }>;
}) {
  const user = await requireAuth(),
    [book, sub, q] = await Promise.all([
      getDreamBook(user.id),
      getProSubscription(user.id),
      searchParams,
    ]);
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
      <StudioHero
        title={greeting}
        accent={first + "!"}
        description={
          book.active?.title ?? "Choose the exam you want to prepare for."
        }
        art="journey"
      >
        <div className="world-hero-tools">
          <GoalPicker book={book} to="/app" />
          {book.dreams.length === 1 && (
            <span>{book.active?.exam.shortName || book.active?.exam.name}</span>
          )}
          {targetDays !== null && targetDays >= 0 && (
            <span>
              {targetDays ? targetDays + " days to target" : "Target day"}
            </span>
          )}
        </div>
      </StudioHero>
      <MyWorldDashboard book={book} userId={user.id} paid={!!sub} />
      {!sub && <IntroTraining book={book} userId={user.id} prompt={q.plans} />}
    </div>
  );
}
