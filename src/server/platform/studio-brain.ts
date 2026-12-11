import { randomInt } from "node:crypto";
import { prisma } from "@/server/db";
import { lockAccount } from "./training-wallet";
import { localDateKey } from "./utils";
export const kinds = ["Memory", "Attention", "Patterns", "Reasoning"] as const;
export function nextKind(previous?: string) {
  return kinds[
    (Math.max(
      -1,
      kinds.findIndex((k) => k === previous),
    ) +
      1) %
      kinds.length
  ];
}
export async function brainDay(userId: string) {
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { timezone: true },
  });
  return localDateKey(new Date(), profile.timezone || "Asia/Kolkata");
}
export async function dailyChallenge(userId: string) {
  const day = await brainDay(userId);
  return prisma.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const existing = await tx.brainSession.findUnique({
      where: { userId_day: { userId, day } },
    });
    if (existing) return existing;
    const last = await tx.brainSession.findFirst({
      where: { userId, day: { lt: day } },
      orderBy: { day: "desc" },
    });
    const kind = nextKind(last?.kind),
      completed = await tx.brainSession.count({
        where: { userId, kind, correct: 3 },
      });
    return tx.brainSession.create({
      data: {
        userId,
        day,
        kind,
        difficulty: Math.min(3, 1 + Math.floor(completed / 2)),
        seed: randomInt(1000000),
      },
    });
  });
}
export function challengeItems(s: {
  seed: number;
  kind: string;
  difficulty: number;
}) {
  const words = [
    "cedar",
    "pearl",
    "amber",
    "lotus",
    "willow",
    "coral",
    "birch",
    "maple",
    "olive",
    "plum",
    "sage",
  ];
  const symbols = ["◆", "●", "▲", "■"];
  const order = Array.from(
    { length: 5 + s.difficulty },
    (_, i) => words[(s.seed + i * 3) % words.length],
  );
  return Array.from({ length: 3 }, (_, i) => {
    const n = (s.seed % 29) + 3 + i * 4,
      step = s.difficulty + 2 + i;
    if (s.kind === "Memory") {
      const index = ((s.seed % 3) + i * 2) % order.length;
      return {
        prompt: "Which word was in position " + (index + 1) + "?",
        answer: order[index],
        study: order.join(" · "),
      };
    }
    if (s.kind === "Attention") {
      const target = symbols[i],
        line = Array.from(
          { length: 12 + s.difficulty * 4 },
          (_, j) => symbols[(Math.floor((n + j * j * 3) / 5) + j) % 4],
        );
      return {
        prompt: "Count " + target + " in this row: " + line.join(" "),
        answer: String(line.filter((v) => v === target).length),
      };
    }
    if (s.kind === "Patterns")
      return {
        prompt:
          "Continue the sequence: " +
          [0, 1, 2, 3].map((j) => n + j * step).join(", ") +
          ", …",
        answer: String(n + 4 * step),
      };
    return {
      prompt:
        "A group has " +
        n +
        " pairs of books. " +
        step +
        " individual books are borrowed. How many books remain?",
      answer: String(2 * n - step),
    };
  }).map((item, index) => {
    const choices = s.kind === "Memory" ? [...order] : Array.from({length: 4}, (_, offset) =>
      String(Math.max(0, Number(item.answer) - ((s.seed + index) % 4)) + offset));
    let seed = (s.seed + index + 1) >>> 0;
    for (let i = choices.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((seed / 4294967296) * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return {...item, choices};
  });
}
