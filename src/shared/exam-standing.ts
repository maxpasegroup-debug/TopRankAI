type Paper = { correctCount: number; incorrectCount: number; unansweredCount: number; scorePercent: number };

export function paperStanding(paper: Paper & { marks: number; maxMarks: number }, first: boolean) {
  const answered = paper.correctCount + paper.incorrectCount;
  const accuracy = answered ? Math.round(100 * paper.correctCount / answered) : null;
  const opening = first ? "Your first paper gives us a baseline." : "Here’s where you stand on your latest paper.";
  const evidence = `You scored ${paper.marks} of ${paper.maxMarks} marks with ${paper.correctCount} correct, ${paper.incorrectCount} incorrect and ${paper.unansweredCount} unanswered.`;
  const precision = accuracy === null ? "There were no attempted answers to measure accuracy." : `Your accuracy on attempted questions was ${accuracy}%.`;
  const next = !answered ? "Start with one question from the review and work through its explanation."
    : paper.unansweredCount > answered ? "Revisit one skipped question. Practise spotting which questions you can solve confidently within the time."
    : paper.incorrectCount ? "Start with the answers you missed and practise those concepts on a fresh paper."
    : "Try a fresh timed paper to see whether you can repeat this result.";
  return [opening, evidence, precision, next].join(" ");
}

export function studyPrescription(paper: Paper, minutes: number, date: string | undefined | null, today: string) {
  const foundation = paper.scorePercent < 50;
  const instruction = foundation
    ? "Start with the explanations for your missed questions. Work through one missed concept each day, then solve five fresh questions on it."
    : paper.scorePercent < 80
      ? "You have a base to build on. Rework your most frequent error, then try a timed set on that topic."
      : "You’re applying the material well. Practise your slowest section under time pressure and check whether you can repeat this score.";
  const days = date ? Math.round((Date.parse(date) - Date.parse(today)) / 86400000) : 0;
  const remaining = days > 0 ? ` You have ${days} days until your target.` : "";
  return `${instruction} Use ${minutes} minutes of revision a day.${remaining} Compare your next timed score to this one to see what improved.`;
}

export function asksForStanding(question: string) {
  return /\b(where (?:do i|am i)|how (?:am i|did i do)|my (?:current )?(?:standing|readiness|level)|(?:am i|i am) (?:exam[- ]?)?ready|(?:can|will) i pass)\b/i.test(question);
}
