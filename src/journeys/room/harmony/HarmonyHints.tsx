import { useState } from 'react';
import { shapeFor } from '../../../core/product/cartoon';
import type { Product } from '../../../core/product/schema';
import { harmonyHints, harmonyRole, type HarmonyHint, type HarmonyRoom, type Tradition } from '../../../core/room/harmony';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { lightStrings } from '../lights/strings';
import { harmonyStrings as t } from './strings';
import './harmony.css';

interface HarmonyHintsProps {
  room: HarmonyRoom;
  byId: ReadonlyMap<string, Product>;
  from: Tradition;
  unitSystem: UnitSystem;
  onShow: (placedId: string) => void;
  onDismiss: (hint: HarmonyHint) => void;
  /** HARM-01.7: opens the question about which way the room faces. */
  onDirection: () => void;
}

/** HARM-01.6: no more than this many hints at once, unless asked for. */
const AT_ONCE = 3;

/** The hint in plain words, with the product's own name as it was typed. */
function words(h: HarmonyHint, units: UnitSystem): string {
  const name = h.placedIds.length > 1 ? t.several(h.name, h.placedIds.length) : h.name;
  const point = h.point ? lightStrings.compass[h.point] : '';
  if (h.rule === 'feet') return t.hints.feet(name, h.slide ? formatLength(h.slide.mm, units) : '', h.slide?.wall ?? '');
  return t.hints[h.rule](name, point);
}

// HARM-01.3 to 01.7: feng shui and vastu suggestions, under the fit checks and never over the
// room. Only drawn when they're switched on in Settings.
export function HarmonyHints({ room, byId, from, unitSystem, onShow, onDismiss, onDirection }: HarmonyHintsProps) {
  const [all, setAll] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const hints = harmonyHints(room, (id) => {
    const p = byId.get(id);
    if (!p) return { name: '?', widthMm: 600, depthMm: 600, heightMm: 600, role: 'other' };
    return { name: p.name, widthMm: p.widthMm, depthMm: p.depthMm, heightMm: p.heightMm, role: harmonyRole(p, shapeFor(p)) };
  }, from);
  const asks = from !== 'fengshui' && room.wallAFacesDeg === null;
  return (
    <section className="harmony" aria-label={t.title[from]} data-testid="harmony">
      <h3>{t.title[from]}</h3>
      {asks && (
        <div className="harmony__hint">
          <p>{t.noDirection}</p>
          <div className="harmony__actions"><button type="button" onClick={onDirection}>{t.setDirection}</button></div>
        </div>
      )}
      {!asks && hints.length === 0 && <p>{t.calm}</p>}
      {(all ? hints : hints.slice(0, AT_ONCE)).map((h) => {
        const id = `${h.key}|${h.placedIds[0]}`;
        return (
          <div key={id} className="harmony__hint" data-testid="harmony-hint" data-rule={h.rule}>
            <div className="harmony__tags">{t.tags[h.from].map((tag) => <span key={tag} className={`harmony__tag${tag === 'vastu' ? '' : ' harmony__tag--feng'}`}>{tag}</span>)}</div>
            <p>{words(h, unitSystem)}</p>
            {why === id && <p className="harmony__why">{t.whys[h.rule]}</p>}
            <div className="harmony__actions">
              <button type="button" onClick={() => onShow(h.placedIds[0]!)}>{t.showMe}</button>
              <button type="button" aria-expanded={why === id} onClick={() => setWhy(why === id ? null : id)}>{t.why}</button>
              <button type="button" onClick={() => onDismiss(h)}>{t.dismiss}</button>
            </div>
          </div>
        );
      })}
      {hints.length > AT_ONCE && <Button onClick={() => setAll(!all)}>{all ? t.fewer : t.more(hints.length - AT_ONCE)}</Button>}
    </section>
  );
}
