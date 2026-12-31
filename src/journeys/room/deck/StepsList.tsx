import { Button } from '../../../ui/components/Button';
import type { DeckStep } from '../../../core/deck/steps';
import type { Shown } from './SlideView';
import { deckStrings as t } from './strings';

interface Props {
  steps: readonly DeckStep[];
  pictureOf: (s: DeckStep) => Shown | null;
  current: string;
  onPick: (id: string) => void;
  onUse: (id: string, use: boolean) => void;
  onMove: (id: string, by: -1 | 1) => void;
  /** Only when some steps weren't noted. */
  onAddSpot: (() => void) | null;
}

/** DECK-01.1: the steps on the left. Those that weren't noted can be put in order (01.3). */
export function StepsList({ steps, pictureOf, current, onPick, onUse, onMove, onAddSpot }: Props) {
  const real = steps.filter((s) => s.id !== 'empty'), guessed = real.some((s) => !s.noted), noted = real.some((s) => s.noted);
  return (
    <nav aria-label={t.steps} className="deck__steps">
      <h2>{t.steps}</h2>
      <p>{!real.length ? t.nothing : !guessed ? t.noted : noted ? t.someNoted : t.guessed}</p>
      <ol>
        {steps.map((s) => {
          const picture = pictureOf(s);
          return (
            <li key={s.id} className={`${s.id === current ? 'is-on' : ''}${s.off ? ' is-off' : ''}`} data-testid="deck-step">
              <input type="checkbox" checked={!s.off} aria-label={t.use(s.title)} onChange={(e) => onUse(s.id, e.target.checked)} />
              {picture ? <img src={picture.picture.url} alt="" /> : <i />}
              <button type="button" className="deck__name" disabled={s.off} aria-current={s.id === current || undefined} onClick={() => onPick(s.id)}>{s.title}</button>
              {!s.noted && s.id !== 'empty' && (
                <span className="deck__arrows">
                  <button type="button" disabled={!s.canGoUp} aria-label={t.earlier(s.title)} onClick={() => onMove(s.id, -1)}>↑</button>
                  <button type="button" disabled={!s.canGoDown} aria-label={t.later(s.title)} onClick={() => onMove(s.id, 1)}>↓</button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {onAddSpot && <Button onClick={onAddSpot}>{t.addSpot}</Button>}
    </nav>
  );
}
