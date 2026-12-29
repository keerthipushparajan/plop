import { useEffect, useRef } from 'react';
import { tidyHex } from '../../../core/room/paint';
import { Icon } from '../../../ui/components/Icon';
import './paint.css';

interface ColourInputProps {
  label: string;
  hex: string;
  onPick: (hex: string) => void;
}

// A button that opens the computer's colour picker. The picker sends its colour when it closes,
// not at every step, so one pick is one undo. It must stay mounted between picks: 0.24.0 lost its
// listener after the first one (FIN-01.1).
export function ColourInput({ label, hex, onPick }: ColourInputProps) {
  const picker = useRef<HTMLInputElement>(null);
  const latest = useRef(onPick);
  latest.current = onPick;
  useEffect(() => {
    const el = picker.current;
    if (!el) return;
    const done = () => { const tidy = tidyHex(el.value); if (tidy) latest.current(tidy); };
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, []);
  useEffect(() => { if (picker.current) picker.current.value = hex.toLowerCase(); }, [hex]);
  return (
    <label className="button button--compact colour-input">
      <Icon name="drop" />{label}
      <input ref={picker} type="color" aria-label={label} defaultValue={hex.toLowerCase()} />
    </label>
  );
}
