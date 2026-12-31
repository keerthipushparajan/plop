import { useEffect, useRef, useState } from 'react';
import type { DeckRoom } from '../../../core/deck/describe';
import { addEarlier, dropEarlier, moveStep, setOff, setWords } from '../../../core/deck/steps';
import { designOf, emptyDesign, type OptionStory } from '../../../core/deck/story';
import type { RoomFile } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { Button } from '../../../ui/components/Button';
import { Icon } from '../../../ui/components/Icon';
import { isTyping } from '../../typing';
import type { useLibrary } from '../products/useLibrary';
import { EarlierSpot } from './EarlierSpot';
import { SlideView, type Slide } from './SlideView';
import { StepsList } from './StepsList';
import { deckStrings as t } from './strings';
import type { Deck } from './useDeck';
import './deck.css';

interface Props { deck: Deck; room: RoomFile; story: OptionStory; deckRoom: DeckRoom; unitSystem: UnitSystem; library: ReturnType<typeof useLibrary> }

/** DECK-01: the steps on the left, the slide in the middle, the pictures along the bottom; laid over the room. */
export function DeckScreen({ deck, room, story, deckRoom, unitSystem, library }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState('cover');
  const [adding, setAdding] = useState(false);
  const { close, steps, used, look, setDeck } = deck, inFront = !!deck.making?.inFront || !!deck.done;
  useEffect(() => { root.current?.focus(); }, []);

  const now = deck.pictureOf(designOf(room));
  const slides: Slide[] = [
    { id: 'cover', kind: 'cover', ...deck.words('cover'), picture: now, before: null, moved: false, plan: null },
    ...used.map((s): Slide => ({ id: s.id, kind: 'step', title: s.title, line: s.line, picture: deck.pictureOf(s.after), before: s.moved ? deck.pictureOf(s.before) : null, moved: !!s.moved, plan: s.id === at ? deck.planOf(s) : null })),
    { id: 'end', kind: 'end', ...deck.words('end'), picture: now, before: deck.pictureOf(emptyDesign()), moved: false, plan: null },
  ];
  const i = Math.max(0, slides.findIndex((s) => s.id === at)), slide = slides[i]!;
  const go = (by: number) => { const next = slides[i + by]; if (next) setAt(next.id); };

  useEffect(() => {
    if (adding || inFront) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); return; }
      if (isTyping(e.target)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const looks = [...(deck.matched.length ? [['photo', t.photo] as const] : [['realistic', t.realistic] as const]), ['cartoon', t.cartoon] as const];
  const how = look === 'photo' ? t.howPhoto(deck.toMake) : look === 'realistic' ? t.howRealistic(deck.toMake) : t.howCartoon;
  const isSpot = story.deck.earlier.some((e) => e.id === slide.id);
  return (
    <div className="deck" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.title} data-testid="deck" inert={inFront || undefined}>
      <header><Button icon={<Icon name="back" />} onClick={close}>{t.back}</Button><h1>{t.title}</h1></header>
      <StepsList steps={steps} current={slide.id} pictureOf={(s) => deck.pictureOf(s.after)} onPick={setAt}
        onUse={(id, use) => setDeck((d) => setOff(d, id, !use))} onMove={(id, by) => { setDeck(() => moveStep(story, deckRoom, id, by)); setAt(id); }}
        onAddSpot={story.base?.products.length ? () => setAdding(true) : null} />
      <main>
        <div className="deck__stage"><SlideView slide={slide} shape={deck.shape} number={i + 1} onWords={(w) => setDeck((d) => setWords(d, slide.id, w))} /></div>
        <div className="deck__nav">
          <Button disabled={i === 0} onClick={() => go(-1)}>{t.previous}</Button>
          <span role="status">{t.slide(i + 1, slides.length)}</span>
          <Button disabled={i === slides.length - 1} onClick={() => go(1)}>{t.next}</Button>
          {isSpot && <Button variant="quiet" onClick={() => { go(-1); setDeck((d) => dropEarlier(d, slide.id)); }}>{t.removeSpot}</Button>}
        </div>
      </main>
      <footer>
        <b>{t.pictures}</b>
        <div className="deck__looks" role="group" aria-label={t.pictures}>{looks.map(([id, name]) => <button key={id} type="button" className="deck-chip" aria-pressed={look === id} onClick={() => deck.pickLook(id)}>{name}</button>)}</div>
        {look === 'photo' && deck.matched.length > 1 && (
          <select aria-label={t.whichPhoto} value={deck.photo ?? ''} onChange={(e) => deck.pickPhoto(e.target.value)}>
            {deck.matched.map((f) => <option key={f} value={f}>{t.photoNumber(room.photos.findIndex((p) => p.file === f) + 1)}</option>)}
          </select>
        )}
        <p>{how}{deck.notEmptied && ` ${t.notEmptied}`}</p>
        <Button variant="main" disabled={!deck.canMake} onClick={deck.make}>{t.make}</Button>
      </footer>
      {adding && story.base && (
        <EarlierSpot room={room} deckRoom={deckRoom} unitSystem={unitSystem} products={story.base.products} shown={library.shown} onClose={() => setAdding(false)}
          onAdd={(spot) => { const id = `spot:${crypto.randomUUID()}`; setDeck(() => addEarlier(story, deckRoom, { id, ...spot })); setAdding(false); setAt(id); }} />
      )}
    </div>
  );
}
