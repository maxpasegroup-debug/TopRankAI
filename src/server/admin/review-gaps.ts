// Reviewed against the practice, assessment, support, Brain Studio and
// coaching flows. Retire an experiment in admin as soon as it ships.
export const experiments = {
  pacing:{
    evidence:"At least a quarter of two papers for the same exam left blank on separate dates",
    change:"Test a section replay showing where time ran out, with the unanswered questions placed first.",
    measure:"Compare the share left blank and accuracy on the next two comparable papers.",
  },
  recovery:{
    evidence:"On two dates the same EVA operation failed without a later success",
    change:"Test a recovery panel showing the last successful step and a reference code for the failed action.",
    measure:"Track how often the same action succeeds on the next visit without a support ticket.",
  },
  replay:{
    evidence:"Multiple attempts at the same Brain Studio game were left unfinished on different dates",
    change:"Test a replay of the last move before exit with a choice of two practice moves and no score.",
    measure:"Compare how often the student finishes the next round of that game.",
  },
  followup:{
    evidence:"A correction on the same topic was followed by failed delayed recall on two different dates",
    change:"Test a side-by-side comparison of two solution methods before the next fresh recall question.",
    measure:"Compare first-try answers on the next two delayed checks of that topic.",
  },
  review:{
    evidence:"Two submitted assessments on separate dates were left without review for at least two days",
    change:"Test an inline review of just the first missed answer before the student leaves the results screen.",
    measure:"Check whether a first mistake is reviewed within 48 hours of the next assessment.",
  },
} as const;
export type Gap=keyof typeof experiments;
type Event={key:string;at:Date};
export function repeated(events:Event[]){
  const dates=new Map<string,Set<string>>();
  for(const {key,at} of events){
    const days=dates.get(key)??new Set<string>();
    days.add(new Date(+at+19800000).toISOString().slice(0,10));
    dates.set(key,days);
    if(days.size>=2)return true;
  }
  return false;
}
export function unresolved(rows:{operation:string;success:boolean;createdAt:Date}[]){
  const resolved=new Set<string>();
  const failures:Event[]=[];
  for(const row of [...rows].sort((a,b)=>+b.createdAt-+a.createdAt)){
    if(row.success)resolved.add(row.operation);
    else if(!resolved.has(row.operation))failures.push({key:row.operation,at:row.createdAt});
  }
  return repeated(failures);
}
