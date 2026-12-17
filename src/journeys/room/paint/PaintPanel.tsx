import { useEffect, useRef, useState } from 'react';
import type { FavouritePaint } from '../../../core/product/schema';
import { litresFor, newPaint, tidyHex } from '../../../core/room/paint';
import { PAINT_FINISHES, type Paint } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { paintStrings as t } from './strings';
import './paint.css';

// FIN-01 / FIN-02: the Paint section at the top of a wall's, the floor's or the ceiling's
// details, as in the paint and lighting mockup Keerthi approved (17 December 2026).

interface PaintPanelProps {
  paint: Paint | undefined;
  /** The colour the surface shows with no paint, so the picker starts there. */
  ownHex: string;
  /** FIN-02.2: the area to paint, in mm². */
  areaMm2: number;
  isWall: boolean;
  onChange: (paint: Paint | undefined) => void;
  /** FIN-01.4: walls only. */
  onAllWalls?: (paint: Paint) => void;
  /** FIN-01.3: the colour being compared on this wall, or null. */
  compare?: string | null;
  onCompare?: (hex: string | null) => void;
}

export function PaintPanel({ paint, ownHex, areaMm2, isWall, onChange, onAllWalls, compare, onCompare }: PaintPanelProps) {
  const hex = paint?.hex ?? ownHex;
  const [typed, setTyped] = useState(hex);
  const [name, setName] = useState(paint?.name ?? '');
  const [badHex, setBadHex] = useState(false);
  const [favourites, setFavourites] = useState<FavouritePaint[]>([]);
  useEffect(() => { setTyped(hex); setBadHex(false); }, [hex]);
  useEffect(() => { setName(paint?.name ?? ''); }, [paint?.name]);
  useEffect(() => { void window.plop.library.paintFavourites().then(setFavourites).catch(() => undefined); }, []);

  // A new colour keeps this surface's finish, coats and coverage.
  const applyColour = (nextHex: string, nextName = name) => onChange({ ...(paint ?? newPaint(nextHex)), hex: nextHex, name: nextName.trim() });
  const commitHex = () => {
    const tidy = tidyHex(typed);
    if (!tidy) { setBadHex(true); return; }
    setBadHex(false);
    if (tidy !== paint?.hex) applyColour(tidy);
  };

  // The colour picker sends its colour when it closes, not at every step, so one pick is one undo.
  const picker = useRef<HTMLInputElement>(null);
  const pickRef = useRef(applyColour);
  pickRef.current = applyColour;
  useEffect(() => {
    const el = picker.current;
    if (!el) return;
    const done = () => { const tidy = tidyHex(el.value); if (tidy) pickRef.current(tidy); };
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, []);
  useEffect(() => { if (picker.current) picker.current.value = hex.toLowerCase(); }, [hex]);
  useEffect(() => { if (comparer.current && compare) comparer.current.value = compare.toLowerCase(); }, [compare]);
  const comparing = !!compare;
  const comparer = useRef<HTMLInputElement>(null);
  const compareRef = useRef(onCompare);
  compareRef.current = onCompare;
  useEffect(() => {
    const el = comparer.current;
    if (!el) return;
    const done = () => { const tidy = tidyHex(el.value); if (tidy) compareRef.current?.(tidy); };
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, [comparing]);

  const saveFavourite = async () => setFavourites(await window.plop.library.addPaintFavourite({ hex, name: name.trim() }));
  const forget = async (f: FavouritePaint) => setFavourites(await window.plop.library.removePaintFavourite(f.hex));
  const m2 = (areaMm2 / 1e6).toFixed(1);

  return (
    <section className="paint" aria-label={t.title} data-testid="paint-panel">
      <h3 className="label-caps">{t.title}</h3>
      {!paint && <p className="room-screen__note">{t.noPaint}</p>}
      <div className="paint__row">
        <input ref={picker} type="color" className="paint__picker" aria-label={t.pick} defaultValue={hex.toLowerCase()} />
        <input className="field__input paint__hex" aria-label={t.hex} value={typed} spellCheck={false} aria-invalid={badHex}
          onChange={(e) => setTyped(e.target.value)} onBlur={commitHex} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitHex(); } }} />
        <input className="field__input paint__name" aria-label={t.name} placeholder={t.namePlaceholder} value={name} maxLength={60} disabled={!paint}
          onChange={(e) => setName(e.target.value)} onBlur={() => { if (paint && name.trim() !== paint.name) onChange({ ...paint, name: name.trim() }); }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </div>
      {badHex && <span className="field__problem" role="alert">{t.hexProblem}</span>}

      <div className="paint__label">{t.favourites}</div>
      <div className="paint__swatches">
        {favourites.map((f) => {
          const what = f.name || f.hex;
          return (
            <button key={f.hex} type="button" className="paint__swatch" style={{ background: f.hex }} aria-label={t.useFavourite(what)} title={what}
              onClick={() => applyColour(f.hex, f.name)} onContextMenu={(e) => { e.preventDefault(); void forget(f); }} />
          );
        })}
        <button type="button" className="paint__swatch paint__swatch--add" aria-label={t.saveFavourite} title={t.saveFavourite} disabled={!paint} onClick={() => void saveFavourite()}>☆</button>
      </div>

      {paint && (
        <>
          <div className="paint__label">{t.finish}</div>
          <div className="paint__chips" role="group" aria-label={t.finish}>
            {PAINT_FINISHES.map((f) => (
              <button key={f} type="button" className="paint__chip" aria-pressed={paint.finish === f} onClick={() => onChange({ ...paint, finish: f })}>{t.finishes[f]}</button>
            ))}
          </div>
          <div className="paint__row">
            <label className="paint__small">{t.coats}
              <select className="field__input" value={paint.coats} onChange={(e) => onChange({ ...paint, coats: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="paint__small">{t.coverage}
              <input className="field__input" type="number" min={1} max={30} step={0.5} defaultValue={paint.coverageM2} key={paint.coverageM2}
                onBlur={(e) => { const v = Number(e.target.value); if (v >= 1 && v <= 30 && v !== paint.coverageM2) onChange({ ...paint, coverageM2: v }); else e.target.value = String(paint.coverageM2); }} />
            </label>
          </div>
          <p className="paint__qty" data-testid="paint-litres"><b>{t.litres(litresFor(areaMm2, paint).toFixed(1))}</b>{t.litresNote(paint.coats, m2, isWall)}</p>
          <div className="paint__buttons">
            {isWall && onAllWalls && <Button variant="main" onClick={() => onAllWalls(paint)}>{t.allWalls}</Button>}
            {isWall && onCompare && <Button onClick={() => onCompare(compare ? null : '#4F6815')}>{compare ? t.stopCompare : t.compare}</Button>}
            <Button variant="quiet" onClick={() => onChange(undefined)}>{t.remove}</Button>
          </div>
          {compare && onCompare && (
            <div className="paint__compare" data-testid="paint-compare">
              <div className="paint__big" style={{ background: paint.hex }}><span>{paint.name || t.thisOne} {paint.hex}</span></div>
              <div className="paint__big" style={{ background: compare }}><span>{t.other} {compare}</span></div>
              <div className="paint__row">
                <input ref={comparer} type="color" className="paint__picker" aria-label={t.compareWith} defaultValue={compare.toLowerCase()} />
                <Button onClick={() => { onChange({ ...paint, hex: compare, name: '' }); onCompare(null); }}>{t.useOther}</Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
