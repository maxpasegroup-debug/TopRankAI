export function PaperGapField({value, onChange}: {value: number | undefined; onChange: (minutes: number) => void}) {
  return <label>Gap between exams (minutes)
    <input type="number" min={5} max={1440} step={1} required style={{width:"100%"}} placeholder="Enter the gap you want between exams" value={Number.isFinite(value) ? value : ""} onChange={event=>onChange(event.currentTarget.valueAsNumber)} />
    <small>Time between submitting one paper and opening the next.</small>
  </label>;
}
