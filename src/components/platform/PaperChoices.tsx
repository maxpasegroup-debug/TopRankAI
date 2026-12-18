import { choiceLabel, singlePaperChoice, requiredPapers, selectedPapers, type StudyExam } from "@/shared/paper-choices";

export function PaperChoices({ exam, codes, onChange }: {
  exam: Pick<StudyExam,"code"|"name"|"parts"> & Partial<Pick<StudyExam,"shortName"|"guideOnly"|"subjectNames">>; codes: string[]; onChange?: (codes: string[]) => void;
}) {
  if (exam.guideOnly && !exam.parts.length) return null;
  const single = singlePaperChoice(exam.code);
  if (!exam.parts.length) return <p className="text-sm text-muted">{exam.subjectNames?.join(" · ")}</p>;
  const required = requiredPapers(exam.code, exam.parts);
  const selected = selectedPapers(exam.code, exam.parts, { partCodes: codes });
  const optional = exam.parts.filter(paper => !required.includes(paper.code));
  const all = selected.length === exam.parts.length;
  if ((exam.code === "CUET" || exam.code === "CUET_UG") && onChange) return <fieldset className="grid min-w-0 gap-2 text-sm">
    <legend className="font-semibold">Choose 1–5 CUET papers · {selected.length} selected</legend>
    <p>Each paper has 50 questions for 250 marks and lasts 60 minutes.</p>
    {selected.map(p => <label key={p.code} className="flex min-h-11 items-center gap-2">
      <input type="checkbox" checked className="accent-brand" onChange={() => onChange(codes.filter(c => c !== p.code))} />
      {p.name}
    </label>)}
    {selected.length < 5 && <select className="tp-input" value="" aria-label="Add CUET paper"
      onChange={event => onChange([...selected.map(p=>p.code), event.target.value])}>
      <option value="" disabled>Add a paper</option>
      {exam.parts.filter(p=>!codes.includes(p.code)).map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
    </select>}
  </fieldset>;
  if (single && onChange) return <label className="grid min-w-0 gap-2 text-sm font-semibold">
    {choiceLabel(exam.code)} · Required
    <select className="tp-input" aria-required="true" value={selected[0]?.code ?? ""} onChange={e=>onChange([e.target.value])}>
      <option value="" disabled>{exam.code==="AISSEE" ? "Choose your class" : "Choose your subject"}</option>
      {exam.parts.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
    </select>
    {selected.map(p=><span key={p.code}>{p.totalQuestions} questions · {p.totalMarks} marks · {p.durationMinutes} min<br/>{p.sectionNames.join(" · ")}</span>)}
  </label>;
  return <fieldset className="study-paper-options grid min-w-0 gap-2 pl-3">
    <legend className="text-sm font-semibold text-ink">{choiceLabel(exam.code)} for {exam.shortName ?? exam.name}</legend>
    {onChange && !!optional.length && <p className="text-sm">{required.length
      ? "The required papers are included. Add any extra papers for your post."
      : exam.code==="AIIMS_NORCET" ? "Choose Stage I, Stage II or both." : "Choose one or more papers."}</p>}
    {onChange && !single && optional.length > 1 && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
      <input type="checkbox" className="accent-brand" checked={all} onChange={() => onChange(all ? required : exam.parts.map(part => part.code))}/> Select all papers
    </label>}
    {exam.parts.map(paper => {
      const included = required.includes(paper.code);
      const checked = selected.some(part => part.code === paper.code);
      if (!onChange && !checked) return null;
      return <div key={paper.code} className="text-sm">
        {onChange && !included ? <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" className="accent-brand" checked={checked}
            onChange={() => onChange(checked ? codes.filter(code => code !== paper.code) : [...codes, paper.code])}/>
          {paper.name}
        </label> : <p className="font-semibold text-ink">{paper.name}{included && <span className="ml-2 text-xs font-normal text-muted">Included automatically</span>}</p>}
        {checked && <p className="text-xs leading-relaxed text-muted">{paper.totalQuestions} questions · {paper.totalMarks} marks · {paper.durationMinutes} min{paper.sectionNames.length > 0 && <><br/>{paper.sectionNames.join(" · ")}</>}</p>}
      </div>;
    })}
  </fieldset>;
}
