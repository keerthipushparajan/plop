import { useLayoutEffect, useState } from 'react';
import { Wordmark } from '../../ui/components/Wordmark';
import { openingStrings } from './strings';
import { playSound } from '../sound';
import { DOT_LANDS_MS, REDUCED_TOTAL_MS, SLIDE_MS, SLIDE_START_MS } from './timing';
import './opening.css';

interface OpeningAnimationProps {
  /** Called once the opening has finished or been skipped. */
  onDone: () => void;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * APP-08: "plop." plops into existence, letter by letter, then the cobalt full stop lands
 * with a striped splash and the screen slides away. The next screen is already rendered
 * underneath, so this never adds waiting time (APP-08.1).
 */
export function OpeningAnimation({ onDone }: OpeningAnimationProps) {
  const [leaving, setLeaving] = useState(false);
  const reduced = prefersReducedMotion();

  // Layout effect, so the skip listeners exist before the opening is first painted: a click
  // the moment it appears must skip it (APP-08.2).
  useLayoutEffect(() => {
    const leaveAt = reduced ? REDUCED_TOTAL_MS - SLIDE_MS : SLIDE_START_MS;
    const leaveTimer = window.setTimeout(() => setLeaving(true), leaveAt);
    const doneTimer = window.setTimeout(onDone, leaveAt + SLIDE_MS);
    // APP-10: a soft plop as the full stop lands. Skipping clears this timer (APP-10.4).
    const plopTimer = window.setTimeout(() => playSound('plop'), reduced ? 0 : DOT_LANDS_MS);
    // APP-08.2: a click or any key skips it straight away.
    const skip = () => onDone();
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(plopTimer);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [onDone, reduced]);

  return (
    <div
      className={`opening${reduced ? ' opening--reduced' : ''}${leaving ? ' opening--leaving' : ''}`}
      data-testid="opening"
      aria-hidden="true"
    >
      <Wordmark size="large" animated />
      <div className="opening__skip label-caps">{openingStrings.skipHint}</div>
    </div>
  );
}
