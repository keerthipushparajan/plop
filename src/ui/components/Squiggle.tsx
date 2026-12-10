import './squiggle.css';

/** Squiggle divider (never on measurement lines). */
export function SquiggleDivider() {
  let d = 'M0 6 Q 10 0 20 6';
  for (let x = 40; x <= 400; x += 20) d += ` T ${x} 6`;
  return (
    <svg className="squiggle-divider" viewBox="0 0 400 12" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Hand-drawn squiggle for empty states. */
export function EmptySquiggle() {
  return (
    <svg className="squiggle-empty" viewBox="0 0 220 70" aria-hidden="true">
      <path d="M6 40 C 30 4, 50 66, 76 34 S 120 6, 140 36 S 186 64, 214 26" />
    </svg>
  );
}
