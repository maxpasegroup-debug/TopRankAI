import type { CheckResult } from "@/server/platform/learning-check";

const firstExercises: Record<string,string> = {
  Ratios: "Write the two parts of a ratio side by side. Add them to find the total number of parts, then solve one similar question.",
  Ordering: "Draw a line and place each person on it as you read each clue. Check the final order against both clues.",
  Comparison: "Cover the options and copy the code once. Compare one character at a time, including its position.",
  "Reading conditions": "Underline the rule and circle the exception. Say which one applies before you choose an answer.",
};

export function AssessmentFeedback({result,general}:{result:CheckResult;general:boolean}) {
  const strengths = result.topics.filter(topic=>topic.total>0 && topic.correct===topic.total);
  const focus = result.focus || result.nextTopic;
  return <div className="assessment-feedback">
    {strengths.length>0 && <p><strong>What went well</strong> You answered every question on {strengths.map(topic=>topic.name.toLowerCase()).join(", ")} correctly in this set.</p>}
    <p><strong>What to practise next</strong> {focus
      ? (general && firstExercises[focus]) || ("Review a missed question on "+focus+". Work through the explanation, then solve a similar question without looking at the answer.")
      : general ? "You got all four foundation questions right. Try subject questions for your chosen exam to see where to focus next."
      : "You answered this set correctly. Try the same topics under exam timing in your next paper."}</p>
    {result.format && <p><strong>Your preferred practice</strong> {result.format === "Worked examples" ? "Start with one solved example. Cover the solution and repeat the steps yourself." : result.format === "Short practice sets" ? "Work in sets of three questions. Review each set before moving to the next." : "After each question, explain why the correct option fits and why one other option fails."}</p>}
  </div>;
}
