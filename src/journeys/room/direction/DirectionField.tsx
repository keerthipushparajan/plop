import { useId, useState } from 'react';
import { wallLetter, walls } from '../../../core/room/geometry';
import { COMPASS, compassPoint, wallAFacing, wallBearings } from '../../../core/room/light';
import type { RoomShape } from '../../../core/room/schema';
import { lightStrings } from '../lights/strings';
import { directionStrings as t } from './strings';
import './direction.css';

interface DirectionFieldProps {
  shape: RoomShape;
  wallAFacesDeg: number | null;
  /** The wall being asked about, when the screen keeps it because it can be clicked in the views; otherwise kept here. */
  wall?: number;
  onWall?: (index: number) => void;
  /** The bearing wall A faces, worked out from whichever wall was answered for. */
  onFacing: (wallADeg: number) => void;
  /** In a finished room: the panel's own heading already asks it. */
  hideTitle?: boolean;
}

/** Rooms with more walls than this only list the wall being asked about, to stay calm. */
const LIST_UP_TO = 8;

// ROOM-09: say which way any one wall faces, and plop. works out the rest. The same answer is
// used by the daylight (LIGHT-02.3), so it is set while adding a room or any time later.
export function DirectionField({ shape, wallAFacesDeg, wall, onWall, onFacing, hideTitle = false }: DirectionFieldProps) {
  const id = useId();
  const [own, setOwn] = useState(0);
  const ws = walls(shape);
  const index = Math.min(wall ?? own, ws.length - 1);
  const letter = wallLetter(index);
  const bearings = wallAFacesDeg === null ? null : wallBearings(shape, wallAFacesDeg);
  const now = bearings ? compassPoint(bearings[index] ?? 0) : null;
  const says = (i: number) => t.one(wallLetter(i), lightStrings.compass[compassPoint(bearings![i] ?? 0)]);
  return (
    <fieldset className="field direction" data-testid="direction">
      <legend className={hideTitle ? 'visually-hidden' : undefined}>{t.title}</legend>
      <span className="field__hint">{t.how} {onWall && (hideTitle ? t.inRoom : t.whileAdding)}</span>
      <div className="direction__row">
        <label className="visually-hidden" htmlFor={id}>{t.wall}</label>
        <select id={id} className="field__input" value={index} onChange={(e) => (onWall ?? setOwn)(Number(e.target.value))}>
          {ws.map((w) => <option key={w.index} value={w.index}>{t.wallOption(wallLetter(w.index))}</option>)}
        </select>
        <span>{t.faces}</span>
      </div>
      <div className="direction__points" role="group" aria-label={t.title}>
        {COMPASS.map((c, i) => (
          <button key={c} type="button" className="add-room__chip" aria-pressed={now === c} aria-label={t.facesLabel(letter, lightStrings.compass[c])}
            onClick={() => onFacing(wallAFacing(shape, index, i * 45))}>{c}</button>
        ))}
      </div>
      <p className="direction__note" role="status">{!bearings ? t.notSet : t.all(ws.length <= LIST_UP_TO ? ws.map((w) => says(w.index)).join(', ') : says(index))}</p>
    </fieldset>
  );
}
