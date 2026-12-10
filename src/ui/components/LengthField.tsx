import { useEffect, useId, useState } from 'react';
import type { UnitSystem } from '../../core/settings';
import { formatLength, parseLength } from '../../core/units';
import './fields.css';

interface LengthFieldProps {
  label: string;
  hint?: string;
  mm: number;
  unitSystem: UnitSystem;
  min: number;
  max: number;
  onChange: (mm: number) => void;
}

/** A measurement box that accepts what people naturally type (spec 4.1). */
export function LengthField({ label, hint, mm, unitSystem, min, max, onChange }: LengthFieldProps) {
  const id = useId();
  const [text, setText] = useState(formatLength(mm, unitSystem));
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { setText(formatLength(mm, unitSystem)); }, [mm, unitSystem]);

  const commit = () => {
    const result = parseLength(text, unitSystem);
    if (!result.ok) {
      setProblem(unitSystem === 'metric' ? `Couldn't read that. Try something like 900 mm or 90 cm.` : `Couldn't read that. Try something like 2' 11" or 35 in.`);
      return;
    }
    if (result.mm < min || result.mm > max) {
      setProblem(`Choose between ${formatLength(min, unitSystem)} and ${formatLength(max, unitSystem)}.`);
      return;
    }
    setProblem(null);
    setText(formatLength(result.mm, unitSystem));
    if (result.mm !== mm) onChange(result.mm);
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="field__hint" id={`${id}-hint`}>{hint}</span>}
      <input
        id={id}
        className="field__input field__input--measure"
        value={text}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-problem` : hint ? `${id}-hint` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
      />
      {problem && (
        <span className="field__problem" id={`${id}-problem`} role="alert">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18v.5" /></svg>
          {problem}
        </span>
      )}
    </div>
  );
}
