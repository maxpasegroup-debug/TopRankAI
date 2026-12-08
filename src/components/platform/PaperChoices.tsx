import { requiredPapers, selectedPapers, type StudyExam } from "@/shared/paper-choices";

export function PaperChoices({ exam, codes, onChange }: {
  exam: StudyExam; codes: string[]; onChange?: (codes: string[]) => void;
}) {
  if (exam.guideOnly) return <p className="text-sm text-muted">Saved exam goal · Exam guide available. Daily practice has not been published yet.</p>;
  if (!exam.parts.length) return <p className="text-sm text-muted">{exam.subjectNames.join(" · ")}</p>;
  const required = requiredPapers(exam.code, exam.parts);
  const selected = selectedPapers(exam.code, exam.parts, { partCodes: codes });
  const optional = exam.parts.filter(paper => !required.includes(paper.code));
  const all = selected.length === exam.parts.length;
  return <fieldset className="study-paper-options grid min-w-0 gap-2 pl-3">
    <legend className="text-sm font-semibold text-ink">Papers for {exam.shortName ?? exam.name}</legend>
    {onChange && optional.length > 1 && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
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
        {checked && <p className="text-xs leading-relaxed text-muted">{paper.totalQuestions} questions · {paper.durationMinutes} min{paper.sectionNames.length > 0 && <><br/>{paper.sectionNames.join(" · ")}</>}</p>}
      </div>;
    })}
    {!selected.length && <p className="text-xs text-muted">Choose at least one paper for this exam.</p>}
  </fieldset>;
}
