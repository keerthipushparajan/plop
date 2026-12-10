import { useId } from 'react';
import './fields.css';

interface ChoiceProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** A row of options where exactly one is chosen (radio buttons that look like pills). */
export function Choice<T extends string>({ label, hint, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="field choice">
      <legend>{label}</legend>
      {hint && <span className="field__hint">{hint}</span>}
      <div className="choice__options">
        {options.map((o) => (
          <label key={o.value} className="choice__option" data-checked={o.value === value}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} className="visually-hidden" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SwitchProps {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** An on/off switch. */
export function Switch({ label, hint, on, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="field switch">
      <div>
        <label htmlFor={id}>{label}</label>
        {hint && <span className="field__hint">{hint}</span>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={on} className="switch__track" onClick={() => onChange(!on)}>
        <span className="switch__thumb" />
        <span className="switch__text">{on ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}
