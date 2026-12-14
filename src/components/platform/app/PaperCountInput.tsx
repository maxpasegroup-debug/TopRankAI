export function PaperCountInput({ value, onChange, id }: {
  value: number; onChange: (value: number) => void; id?: string;
}) {
  return <input type="number" inputMode="numeric" id={id} className="tp-input"
    min={1} step={1} required value={value || ""} placeholder="Papers per day"
    onChange={event => onChange(Number(event.target.value))} />;
}
