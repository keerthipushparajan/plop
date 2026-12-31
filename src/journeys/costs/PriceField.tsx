import { useState } from 'react';
import { amountText, parsePrice, type Money } from '../../core/money';
import { costStrings as t } from './strings';

interface PriceFieldProps {
  id?: string;
  /** Read out for the box; leave out when a visible label points at `id`. */
  label?: string;
  value: Money | null;
  currency: string;
  placeholder: string;
  onChange: (price: Money | null) => void;
}

/** COST-01.4: a box for a price. Every sum follows while you type; something unreadable changes nothing. */
export function PriceField({ id, label, value, currency, placeholder, onChange }: PriceFieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const wrong = typed !== null && parsePrice(typed, currency) === 'invalid';
  return (
    <input id={id} aria-label={label} className="field__input price-field" inputMode="decimal" autoComplete="off" placeholder={placeholder}
      value={typed ?? (value ? amountText(value) : '')} aria-invalid={wrong} title={wrong ? t.priceProblem : undefined}
      onChange={(e) => {
        setTyped(e.target.value);
        const price = parsePrice(e.target.value, currency);
        if (price !== 'invalid') onChange(price);
      }}
      onBlur={() => setTyped(null)} />
  );
}

/** COST-01.5: how many litres a tin holds. */
export function TinField({ label, litres, onChange }: { label: string; litres: number; onChange: (litres: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const read = (text: string) => { const n = Number(text.trim().replace(',', '.')); return n >= 0.1 && n <= 1000 ? n : null; };
  return (
    <input aria-label={label} className="field__input price-field price-field--tin" inputMode="decimal" autoComplete="off" value={typed ?? String(litres)} aria-invalid={typed !== null && read(typed) === null}
      onChange={(e) => { setTyped(e.target.value); const n = read(e.target.value); if (n !== null) onChange(n); }}
      onBlur={() => setTyped(null)} />
  );
}
