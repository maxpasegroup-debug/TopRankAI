type Turn = { prompt: string | null; reply: string | null };
// Extract the main subject of older turns, retain just the most relevant earlier
// explanation and the latest exchange. No separate summarisation call.
export function conversationMemory(newest: Turn[], question: string) {
  const terms = new Set(
    question.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [],
  );
  const score = (row: Turn) =>
    [...terms].filter((word) => row.prompt?.toLowerCase().includes(word))
      .length;
  const prior = newest.slice(1, 12).sort((a, b) => score(b) - score(a))[0];
  const last = newest[0];
  return {
    earlierTopics: newest
      .slice(2, 12)
      .map((row) => row.prompt?.split(/[.?!\n]/)[0].slice(0, 42))
      .filter(Boolean)
      .reverse()
      .join(" · ")
      .slice(-260),
    relevant:
      prior && score(prior) > 0
        ? prior.prompt?.slice(0, 100) + " → " + prior.reply?.slice(0, 290)
        : undefined,
    last: last
      ? [last.prompt?.slice(0, 250), last.reply?.slice(-600)]
      : undefined,
  };
}
export function greeting(text: string) {
  return /^(hey+|hi+|hello+|good (morning|evening|afternoon)|thanks?|thank you)[\s!.😊👋]*$/iu.test(
    text.trim(),
  );
}
