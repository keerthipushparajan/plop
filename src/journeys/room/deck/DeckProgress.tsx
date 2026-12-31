import { useEffect, useRef } from 'react';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { RevealBar } from '../reveal/RevealStage';
import { deckStrings as t } from './strings';
import type { Deck, MakingDeck } from './useDeck';

/** DECK-01.1: the way in, in the room's side panel. */
export const DeckEntry = ({ onOpen }: { onOpen: () => void }) => (
  <section className="deck-entry"><h2>{t.heading}</h2><p className="room-screen__note">{t.about}</p><Button onClick={onOpen}>{t.open}</Button></section>
);

const whereOf = (m: MakingDeck) => (m.n ? t.picture(m.n, m.of) : t.file);

/** DECK-01.7: how far it is while someone carries on designing, laid over the views. */
export function DeckPill({ deck, lower }: { deck: Deck; lower: boolean }) {
  const { making } = deck;
  if (!making || making.inFront) return null;
  return <div className={`reveal-pill deck-pill${lower ? ' is-lower' : ''}`}><span role="status">{t.pill}</span><RevealBar share={making.share} /><Button compact onClick={deck.bringBack}>{whereOf(making)}</Button><Button compact onClick={deck.cancel}>{t.cancel}</Button></div>;
}

/** DECK-01.7: how far it is, over the steps, and then where the file is. */
export function DeckProgress({ deck }: { deck: Deck }) {
  const { making, done, forgetDone } = deck, first = useRef<HTMLHeadingElement>(null);
  const inFront = !!making?.inFront;
  useEffect(() => { if (inFront) first.current?.focus(); }, [inFront]);
  if (done) {
    return (
      <Dialog title={t.done} onClose={forgetDone}>
        <p>{t.saved(done)}</p>
        <div className="dialog__actions"><Button onClick={forgetDone}>{t.close}</Button><Button variant="main" onClick={deck.showFolder}>{t.show}</Button></div>
      </Dialog>
    );
  }
  if (!making || !inFront) return null;
  const where = whereOf(making);
  return (
    <div className="dialog-scrim">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="deck-busy">
        <h2 id="deck-busy" ref={first} tabIndex={-1}>{t.busy}</h2>
        <RevealBar share={making.share} />
        <p role="status">{where}</p>
        <p>{t.stay}</p>
        <div className="dialog__actions"><Button onClick={deck.cancel}>{t.cancel}</Button><Button onClick={deck.carryOn}>{t.carryOn}</Button></div>
      </div>
    </div>
  );
}
