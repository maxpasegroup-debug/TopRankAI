import { z } from "zod";
import { buildCustomTest } from "../actions/pro";
import { CUSTOM_TEST_MIN_QUESTIONS } from "@/shared/pro";
import {
  getCustomTestOptions,
  listCustomTests,
} from "../platform/custom-tests";
import {
  getPlannerData,
  getCalendarData,
  getSyllabusView,
} from "../platform/insights";
import {
  getWeeklyReport,
  getRevisionSheet,
  reportRangeLabel,
} from "../platform/reports";
import { getProSubscription } from "../platform/pro";

import { StudyMessage } from "../platform/public-message";
import type { Book, Data } from "./student";

export const tools = [
  "examGuide",
  "weeklyReport",
  "revisionSheet",
  "planner",
  "syllabus",
  "practice",
  "buildTest",
  "replay",
  "gradeReplay",
];
export async function studyTools(
  userId: string,
  book: Book,
  op: string,
  data: Data,
) {
  if (op === "examGuide") {
    const code = z.string().min(1).max(160).parse(data.code);
    const { getDirectoryExam } = await import("../platform/exam-directory");
    const exam = await getDirectoryExam(code);
    if (!exam) throw new StudyMessage("This exam guide is unavailable.");
    const { getExamGuide } = await import("@/data/exam-guides");
    const { name, categoryName, summary } = exam;
    return { name, categoryName, summary, ...getExamGuide(exam) };
  }
  if (op === "replay" || op === "gradeReplay") {
    const id = z.string().min(1).max(160).parse(data.id);
    const { openReplay, gradeReplay } = await import("../platform/replay");
    const result =
      op === "replay"
        ? await openReplay(userId, id)
        : await gradeReplay(
            userId,
            id,
            z
              .array(
                z.object({
                  questionId: z.string().max(160),
                  selected: z.array(z.string().max(160)).max(40),
                }),
              )
              .max(500)
              .parse(data.responses),
          );
    if (!result)
      throw new StudyMessage(
        "Redo is available on paid plans for 72 hours after submission, for papers with objective questions.",
      );
    return result;
  }
  const exam = book.active?.target;
  if (!exam || data.code !== exam.code)
    throw new StudyMessage("Select your current exam again.");
  if (op === "practice") {
    const [options, tests] = await Promise.all([
      getCustomTestOptions(userId, exam),
      listCustomTests(userId, exam.examId),
    ]);
    return {
      options,
      min: CUSTOM_TEST_MIN_QUESTIONS,
      tests: tests.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.attempt?.status ?? t.status,
        minutes: t.durationMinutes,
        count: t.questionIds.length,
      })),
    };
  }
  if (op === "buildTest") {
    const result = await buildCustomTest(data);
    if (!result.ok) throw new StudyMessage(result.message);
    return result.data;
  }
  if (op === "planner") {
    const [planner, calendar] = await Promise.all([
      getPlannerData(userId, exam),
      getCalendarData(userId, exam),
    ]);
    const { goals, revision, weakest } = planner;
    return {
      goals: goals.map(({ id, title, progress, target, completedAt }) => ({
        id,
        title,
        progress,
        target,
        completed: !!completedAt,
      })),
      weakest,
      revision: revision.map(({ id, resolvedTopic, dueDate, question }) => ({
        id,
        dueDate,
        title: resolvedTopic?.title ?? question?.subject.name ?? "Revision",
        question: question?.text,
      })),
      events: calendar.events
        .filter((e) => e.examId === exam.examId)
        .map(({ title, status, startDate, endDate, id }) => ({
          title,
          status,
          startDate,
          endDate,
          id,
        })),
    };
  }
  if (op === "syllabus") {
    const { subjects } = await getSyllabusView(userId, exam);
    return {
      subjects: subjects.map(({ id, name, topicCount, completed, units }) => ({
        id,
        name,
        topicCount,
        completed,
        chapters: units.flatMap((u) =>
          u.chapters.map((ch) => ({
            id: ch.id,
            title: ch.title,
            topics: ch.topics.map((t) => ({
              title: t.title,
              id: t.id,
              done: t.progress[0]?.status === "COMPLETED",
            })),
          })),
        ),
      })),
    };
  }
  const subscription = await getProSubscription(userId);
  if (!subscription)
    throw new StudyMessage("This report needs an active Standard or Pro plan.");
  if (op === "revisionSheet") return getRevisionSheet(userId, exam, 30);
  const report = await getWeeklyReport(
    userId,
    exam,
    subscription.plan === "PRO_MONTHLY",
  );
  const { current, previous, subjects, weakTopics, streak, insight, weeks } =
    report;
  return {
    range: reportRangeLabel(report),
    current,
    previous,
    subjects,
    weakTopics,
    streak,
    insight,
    weeks,
  };
}
