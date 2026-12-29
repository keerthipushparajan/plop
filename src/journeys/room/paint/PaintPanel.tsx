import { paintNameShown } from '../../../core/room/readyColours';
import { useEffect, useState } from 'react';
import { litresFor, newPaint, tidyHex } from '../../../core/room/paint';
import { PAINT_FINISHES, type Paint } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { Fold } from '../../../ui/components/Fold';
import { Icon } from '../../../ui/components/Icon';
import { ColourInput } from './ColourInput';
import { paintStrings as t } from './strings';
import { colourName, Swatches, useSavedColours } from './Swatches';
import './paint.css';

// FIN-01 / FIN-02: Colour, Compare, Finish and How much to buy, under Where and what's on it now
// (clearer room screen mockup, approved by Keerthi 29 December 2026).

interface PaintPanelProps {
  /** The paint that shows there now; undefined when bare, covered, or different from wall to wall. */
  paint: Paint | undefined;
  /** The colour the surface shows with no paint, so the picker starts there. */
  ownHex: string;
  /** FIN-02.2: the area to paint, in mm². */
  areaMm2: number;
  isWall: boolean;
  /** A colour picked: painted from each surface's own paint, keeping its finish, coats and coverage. */
  onColour: (hex: string, name: string) => void;
  /** Anything else about the paint (finish, name, coats, coverage). */
  onChange: (change: Partial<Omit<Paint, 'hex'>>) => void;
  /** FIN-01.4: one wall only. */
  onAllWalls?: (paint: Paint) => void;
  /** FIN-01.3: one wall only. */
  onCompare?: () => void;
  onSaved: () => void;
}

export function PaintPanel({ paint, ownHex, areaMm2, isWall, onColour, onChange, onAllWalls, onCompare, onSaved }: PaintPanelProps) {
  const hex = paint?.hex ?? ownHex;
  const { saved, save, forget } = useSavedColours();
  const pick = (h: string, name = colourName(h, saved)) => { if (h !== paint?.hex || name !== paint.name) onColour(h, name); };
  return (
    <section className="tool-panel" aria-label={t.title} data-testid="paint-panel">
      <div className="tool-step">
        <h3>{t.colour}</h3>
        <Swatches saved={saved} chosen={paint?.hex ?? null} onPick={pick} onForget={(f) => void forget(f)} />
        <div className="tool-pair">
          <ColourInput label={t.any} hex={hex} onPick={(h) => pick(h)} />
          <Button compact icon={<Icon name="star" />} disabled={!paint} onClick={() => { if (paint) void save({ hex: paint.hex, name: paint.name }).then(onSaved); }}>{t.save}</Button>
        </div>
      </div>
      {(onCompare || onAllWalls) && (
        <div className="tool-step">
          {onCompare && <Button className="tool-step__wide" icon={<Icon name="compare" />} onClick={onCompare}>{t.compare}</Button>}
          {onAllWalls && <Button className="tool-step__wide" icon={<Icon name="allWalls" />} disabled={!paint} onClick={() => { if (paint) onAllWalls(paint); }}>{t.allWalls}</Button>}
        </div>
      )}
      {paint && (
        <div className="tool-step">
          <h3>{t.finish}</h3>
          <div className="paint__chips" role="group" aria-label={t.finish}>
            {PAINT_FINISHES.map((f) => (
              <button key={f} type="button" className="paint__chip" aria-pressed={paint.finish === f} onClick={() => onChange({ finish: f })}>{t.finishes[f]}</button>
            ))}
          </div>
        </div>
      )}
      <CodeAndName paint={paint} hex={hex} onHex={(h) => pick(h)} onName={(name) => onChange({ name })} />
      {paint && <HowMuch paint={paint} areaMm2={areaMm2} isWall={isWall} onChange={onChange} />}
    </section>
  );
}

/** FIN-01.1: the colour's code and name, typed. */
function CodeAndName({ paint, hex, onHex, onName }: { paint: Paint | undefined; hex: string; onHex: (hex: string) => void; onName: (name: string) => void }) {
  const [typed, setTyped] = useState(hex);
  const shown = paint ? paintNameShown(paint) : '';
  const [name, setName] = useState(shown);
  const [badHex, setBadHex] = useState(false);
  useEffect(() => { setTyped(hex); setBadHex(false); }, [hex]);
  useEffect(() => { setName(shown); }, [shown]);
  const commitHex = () => {
    const tidy = tidyHex(typed);
    setBadHex(!tidy);
    if (!tidy) return;
    setTyped(tidy);
    // Leaving the box untouched on a bare surface doesn't paint it.
    if (tidy !== hex) onHex(tidy);
  };
  return (
    <div className="tool-step">
      <div className="tool-pair">
        <label className="paint__small">{t.hex}
          <input className="field__input paint__hex" value={typed} spellCheck={false} aria-invalid={badHex}
            onChange={(e) => setTyped(e.target.value)} onBlur={commitHex} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitHex(); } }} />
        </label>
        <label className="paint__small">{t.name}
          <input className="field__input" placeholder={t.namePlaceholder} value={name} maxLength={60} disabled={!paint}
            onChange={(e) => setName(e.target.value)} onBlur={() => { if (paint && name.trim() !== shown) onName(name.trim()); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        </label>
      </div>
      {badHex && <span className="field__problem" role="alert">{t.hexProblem}</span>}
    </div>
  );
}

/** FIN-02.2: litres, folded away with the litres on the fold itself. */
function HowMuch({ paint, areaMm2, isWall, onChange }: { paint: Paint; areaMm2: number; isWall: boolean; onChange: PaintPanelProps['onChange'] }) {
  const litres = litresFor(areaMm2, paint).toFixed(1);
  return (
    <Fold id="how-much" title={t.howMuch} summary={t.litres(litres)}>
      <p className="paint__qty" data-testid="paint-litres"><b>{t.litres(litres)}</b>{t.litresNote(paint.coats, (areaMm2 / 1e6).toFixed(1), isWall)}</p>
      <div className="tool-pair">
        <label className="paint__small">{t.coats}
          <select className="field__input" value={paint.coats} onChange={(e) => onChange({ coats: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="paint__small">{t.coverage}
          <input className="field__input" type="number" min={1} max={30} step={0.5} defaultValue={paint.coverageM2} key={paint.coverageM2}
            onBlur={(e) => { const v = Number(e.target.value); if (v >= 1 && v <= 30 && v !== paint.coverageM2) onChange({ coverageM2: v }); else e.target.value = String(paint.coverageM2); }} />
        </label>
      </div>
    </Fold>
  );
}

/** A new colour on one surface: its finish, coats and coverage stay (FIN-01). */
export const inColour = (now: Paint | undefined, hex: string, name: string): Paint => ({ ...(now ?? newPaint(hex)), hex, name });
