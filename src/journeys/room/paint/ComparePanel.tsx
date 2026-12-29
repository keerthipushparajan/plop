import { paintNameShown } from '../../../core/room/readyColours';
import type { Paint } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { ColourInput } from './ColourInput';
import { paintStrings as t } from './strings';
import { colourName, Swatches, useSavedColours } from './Swatches';
import './paint.css';

interface ComparePanelProps {
  /** "Wall A". */
  wall: string;
  paint: Paint | undefined;
  /** The colour the wall shows with no paint. */
  ownHex: string;
  /** The right half's colour, or null until one is picked. */
  right: string | null;
  onRight: (hex: string) => void;
  onKeepLeft: () => void;
  onKeepRight: (hex: string, name: string) => void;
}

// FIN-01.3: Compare two colours, as its own step. The wall itself is split in the 3D view.
export function ComparePanel({ wall, paint, ownHex, right, onRight, onKeepLeft, onKeepRight }: ComparePanelProps) {
  const { saved } = useSavedColours();
  const rightName = right ? colourName(right, saved) : '';
  return (
    <section className="tool-panel" data-testid="compare-panel">
      <h2>{t.compare}</h2>
      <p className="compare__how">{t.compareHow(wall)}</p>
      <div className="compare">
        <div className="compare__half" role="group" aria-label={t.leftHalf}>
          <small>{t.leftHalf}</small>
          <span className="compare__colour" style={{ background: paint?.hex ?? ownHex }} aria-hidden="true" />
          <b>{paint ? paintNameShown(paint) || t.yourColour : t.plainWall}</b>
          <small className="compare__code">{paint?.hex ?? t.unpaintedNote}</small>
          <Button compact onClick={onKeepLeft}>{t.keep}</Button>
        </div>
        <div className="compare__half" role="group" aria-label={t.rightHalf}>
          <small>{t.rightHalf}</small>
          <span className={`compare__colour${right ? '' : ' is-empty'}`} style={right ? { background: right } : undefined} aria-hidden="true" />
          <b>{right ? rightName || t.yourColour : t.pickAColour}</b>
          <small className="compare__code">{right ?? t.below}</small>
          <Button compact disabled={!right} onClick={() => { if (right) onKeepRight(right, rightName); }}>{t.keep}</Button>
        </div>
      </div>
      <div className="tool-step">
        <h3>{t.rightColour}</h3>
        <Swatches saved={saved} chosen={right} onPick={onRight} />
        <ColourInput label={t.anyOther} hex={right ?? paint?.hex ?? ownHex} onPick={onRight} />
      </div>
    </section>
  );
}
