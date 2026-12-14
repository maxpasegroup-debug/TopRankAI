import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import IntroPage from "@/app/app/intro/page";
import { introQuestions } from "@/server/platform/intro-catalog";

const mock = vi.hoisted(() => ({ find: vi.fn(), close: vi.fn(), paid: vi.fn() }));
vi.mock("@/server/db", () => ({ prisma: { introductoryMock: { findUnique: mock.find, updateMany: mock.close } } }));
vi.mock("@/server/auth/session", () => ({ requireAuth: async () => ({ id: "learner" }) }));
vi.mock("@/server/platform/pro", () => ({ hasPro: mock.paid }));
vi.mock("@/server/platform/studio-dreams", () => ({ getDreamBook: vi.fn() }));
vi.mock("@/server/actions/introductory-mock", () => ({ startIntroductoryMock: vi.fn() }));
vi.mock("@/components/platform/app/IntroMockPlayer", () => ({
  IntroMockPlayer: ({ questions }: { questions: unknown[] }) => <pre>{JSON.stringify(questions)}</pre>,
}));

const questions = introQuestions("AIIMS_NORCET");
const sitting = { examName: "AIIMS NORCET", questions, answers: questions.map(q => q.correct), revision: 0 };
const page = async () => renderToStaticMarkup(await IntroPage({ searchParams: Promise.resolve({}) }));
beforeEach(() => { vi.clearAllMocks(); mock.paid.mockResolvedValue(false); });

it("sends only question text and options to the active player", async () => {
  mock.find.mockResolvedValue({ ...sitting, submittedAt: null, deadline: new Date(Date.now() + 60000) });
  const html = await page();
  expect(html).toContain(questions[0].text);
  expect(html).not.toContain(questions[0].explanation);
  expect(html).not.toContain("correct");
  expect(mock.find).toHaveBeenCalledWith({ where: { userId: "learner" } });
});

it("closes an expired sample and withholds its score and solutions on a free account", async () => {
  const deadline = new Date(0);
  mock.find.mockResolvedValue({ ...sitting, deadline, submittedAt: null });
  const html = await page();
  expect(mock.close).toHaveBeenCalledWith({ where: { userId: "learner", submittedAt: null }, data: { submittedAt: deadline } });
  expect(html).toContain("View subscription plans");
  expect(html).not.toContain("6 of 6 correct");
  expect(html).not.toContain(questions[0].explanation);
});

it("returns the saved review to a subscriber without a note-generation action", async () => {
  mock.find.mockResolvedValue({ ...sitting, submittedAt: new Date(), deadline: new Date(0) });
  mock.paid.mockResolvedValue(true);
  const html = await page();
  expect(html).toContain("6 of 6 correct");
  expect(html).toContain(questions[0].explanation);
  expect(html).not.toMatch(/generate notes|save note/i);
});
