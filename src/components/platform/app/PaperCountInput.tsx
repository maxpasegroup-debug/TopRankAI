export function PaperCountInput({ value, max, onChange, id }: {
  value: number; max: number; onChange: (value: number) => void; id?: string;
}) {
  return <input type="number" inputMode="numeric" id={id} className="tp-input"
    min={1} max={max} step={1} required value={value || ""} placeholder={`1–${max}`}
    onChange={event => onChange(Number(event.target.value))} />;
}
