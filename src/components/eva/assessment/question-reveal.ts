/** Display timing only. It never edits, generates or reorders assessment content. */
export function questionRevealPlan(question: string, choices: readonly string[]) {
  const words=(text:string)=>text.match(/\S+\s*/g)??[];
  const questionWords=words(question),choiceWords=choices.map(words);
  const questionDuration=Math.max(650,Math.min(2600,questionWords.length*65));
  let end=questionDuration+200;
  const options=choiceWords.map(tokens=>{const start=end,duration=Math.max(300,Math.min(1100,tokens.length*45));end+=duration+130;return{tokens,start,duration};});
  return {question:questionWords,questionDuration,options,total:end-130};
}
export function questionRevealFrame(plan:ReturnType<typeof questionRevealPlan>,elapsed:number){
  const text=(tokens:string[],progress:number)=>tokens.slice(0,Math.max(0,Math.min(tokens.length,Math.ceil(tokens.length*progress)))).join("");
  return {question:text(plan.question,elapsed/plan.questionDuration),choices:plan.options.map(option=>text(option.tokens,(elapsed-option.start)/option.duration)),complete:elapsed>=plan.total};
}
