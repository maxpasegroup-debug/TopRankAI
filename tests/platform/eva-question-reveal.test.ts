import assert from "node:assert/strict";
import { test } from "vitest";
import { questionRevealFrame, questionRevealPlan } from "@/components/eva/assessment/question-reveal";

test("EVA asks the complete question before revealing any answer, in supplied order",()=>{
  const question="A plan changes. What would you do next?",choices=["Ask what changed","Try a different approach","Pause and make a new plan"];
  const plan=questionRevealPlan(question,choices);
  assert.equal(questionRevealFrame(plan,0).question,"");
  assert.ok(questionRevealFrame(plan,plan.questionDuration/2).question.length<question.length);
  assert.deepEqual(questionRevealFrame(plan,plan.questionDuration).choices,["","",""]);
  for(let i=0;i<choices.length;i++){
    const frame=questionRevealFrame(plan,plan.options[i].start+plan.options[i].duration);
    assert.deepEqual(frame.choices.slice(0,i+1),choices.slice(0,i+1));
    assert.ok(frame.choices.slice(i+1).every(choice=>choice===""));
  }
  assert.deepEqual(questionRevealFrame(plan,plan.total),{question,choices,complete:true});
});

test("skip animation and reduced motion preserve the exact question and all options",()=>{
  const question="Choose a next step — at your own pace.",choices=["First choice", "A different choice", "I'd try both"];
  const plan=questionRevealPlan(question,choices);
  assert.deepEqual(questionRevealFrame(plan,Infinity),{question,choices,complete:true});
  assert.equal(questionRevealFrame(plan,plan.total-1).complete,false);
});

test("question reveal does not mutate or reorder the issued answers",()=>{
  const choices=Object.freeze(["B", "A", "C", "E", "D"]),plan=questionRevealPlan("Which one?",choices);
  assert.deepEqual(questionRevealFrame(plan,Infinity).choices,choices);
  assert.ok(plan.total<9000);
});
