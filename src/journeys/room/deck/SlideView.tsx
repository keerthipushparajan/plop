import type { CSSProperties } from 'react';
import { deckLayout, lettersFor, SLIDE, type Box, type WordsBox } from '../../../core/deck/layout';
import { deckWords } from '../../../core/deck/words';
import { Wordmark } from '../../../ui/components/Wordmark';
import type { DeckPicture } from './deckPictures';
import { deckStrings as t } from './strings';

// DECK-01.1: one slide as it will be in the file, with its words to type over. Both use the same
// layout (core/deck/layout.ts), so what is here is what comes out.

export interface Shown { picture: DeckPicture; real: boolean }
export interface Slide {
  id: string;
  kind: 'cover' | 'step' | 'end';
  title: string;
  line: string;
  picture: Shown | null;
  /** Where it was, for a move; the empty room, on the last slide. */
  before: Shown | null;
  moved: boolean;
  plan: { url: string; width: number; height: number } | null;
}

const at = (b: Box): CSSProperties => ({ left: `${(b.x / SLIDE.w) * 100}%`, top: `${(b.y / SLIDE.h) * 100}%`, width: `${(b.w / SLIDE.w) * 100}%`, height: `${(b.h / SLIDE.h) * 100}%` });
/** Points to a share of the slide's own width. */
const size = (points: number) => `${(points / 72 / SLIDE.w) * 100}cqw`;

export function SlideView({ slide, shape, number, onWords }: { slide: Slide; shape: { width: number; height: number }; number: number; onWords: (words: { title?: string; line?: string }) => void }) {
  const lay = deckLayout(shape, slide.plan ?? { width: 2, height: 1 }), words = lay[slide.kind];
  const typed = (which: 'title' | 'line', b: WordsBox) => (
    <textarea key={which} className={`deck-slide__${which}${b.low ? ' is-low' : ''}`} aria-label={which === 'title' ? t.slideTitle : t.slideLine} value={slide[which]} maxLength={which === 'title' ? 200 : 400} rows={1}
      style={{ ...at(b), fontSize: size(which === 'title' ? lettersFor(slide.title, b) : b.most) }}
      onChange={(e) => onWords({ [which]: e.target.value.replace(/\n/g, ' ') })} />
  );
  const picture = (p: Shown | null, b: Box, alt: string) => (
    <div className="deck-slide__picture" style={at(b)}>
      {p ? <img src={p.picture.url} alt={alt} /> : <span>{t.drawing}</span>}
      {p && !p.real && b === main && <small>{t.sketch}</small>}
    </div>
  );
  const main = slide.kind === 'end' ? lay.ends[1] : lay.picture;
  return (
    <div className={`deck-slide deck-slide--${slide.kind}`} data-testid="deck-slide">
      {slide.kind === 'cover' && <div className="deck-slide__wordmark" style={at(lay.wordmark)}><Wordmark /></div>}
      {typed('title', words.title)}
      {typed('line', words.line)}
      {slide.kind === 'step' && slide.plan && <img className="deck-slide__plan" src={slide.plan.url} alt="" style={at(slide.moved ? lay.planBesideWas : lay.plan)} data-testid="deck-plan" />}
      {slide.moved && <><b className="deck-slide__was" style={{ ...at(lay.wasWords), fontSize: size(14) }}>{deckWords.whereItWas}</b>{picture(slide.before, lay.was, deckWords.whereItWas)}</>}
      {slide.kind === 'end' && picture(slide.before, lay.ends[0], deckWords.before)}
      {picture(slide.picture, main, slide.title)}
      {slide.kind === 'step' && <i className="deck-slide__number" style={{ ...at(lay.number), fontSize: size(11) }}>{number}</i>}
    </div>
  );
}
