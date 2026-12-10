import { useEffect, useId, useState } from 'react';
import './fields.css';

interface AngleFieldProps {
  label: string;
  degrees: number;
  onChange: (degrees: number) => void;
  /** Smallest and largest angle allowed, in degrees. */
  min?: number;
  max?: number;
}

const show = (deg: number) => `${Math.round(deg * 100) / 100}°`;

/** A corner angle in degrees. Accepts "90", "90°" or "90 deg"; sends each readable value while typing. */
export function AngleField({ label, degrees, onChange, min = 1, max = 359 }: AngleFieldProps) {
  const id = useId();
  const [text, setText] = useState(show(degrees));
  const [problem, setProblem] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  useEffect(() => { if (!typing) setText(show(degrees)); }, [degrees, typing]);
  const read = (typed: string) => {
    const m = /^\s*(\d+(?:[.,]\d+)?)\s*(?:°|deg|degrees)?\s*$/i.exec(typed);
    const value = m ? Number(m[1]!.replace(',', '.')) : NaN;
    return Number.isFinite(value) && value >= min && value <= max ? value : null;
  };
  const type = (typed: string) => {
    setTyping(true);
    setText(typed);
    const value = read(typed);
    if (value !== null && value !== degrees) onChange(value);
  };
  const commit = () => {
    setTyping(false);
    const value = read(text);
    if (value === null) { setProblem(`Type an angle between ${min}° and ${max}°, like 90 or 135.`); return; }
    setProblem(null);
    setText(show(value));
    if (value !== degrees) onChange(value);
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="field__input field__input--measure" value={text} inputMode="decimal" aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(e) => type(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
      {problem && <span className="field__problem" id={`${id}-problem`} role="alert">{problem}</span>}
    </div>
  );
}
