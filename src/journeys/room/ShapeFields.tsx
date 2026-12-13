import { outline, wallLetter } from '../../core/room/geometry';
import { unusualWall, WALL_LIMITS } from '../../core/room/rules';
import type { RoomShape } from '../../core/room/schema';
import { CLOSE_GAP_MM, closeGap, lShapeMismatch, shapeProblem } from '../../core/room/shapes';
import type { UnitSystem } from '../../core/settings';
import { formatLength } from '../../core/units';
import { AngleField } from '../../ui/components/AngleField';
import { Button, PlusIcon } from '../../ui/components/Button';
import { LengthField } from '../../ui/components/LengthField';
import { shapeStrings as t } from './shapeStrings';

interface ShapeFieldsProps {
  shape: RoomShape;
  unitSystem: UnitSystem;
  onChange: (shape: RoomShape) => void;
}

const MAX_WALLS = 40;
const MIN_WALLS = 3;

// The measurements for each room shape in the add-a-room Shape and size step:
// rectangle (ROOM-01), L-shape (ROOM-02) and wall by wall (ROOM-03).
export function ShapeFields({ shape, unitSystem, onChange }: ShapeFieldsProps) {
  const length = (label: string, mm: number, change: (mm: number) => void, warn?: string | null) => (
    <LengthField label={label} mm={mm} unitSystem={unitSystem} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm} live onChange={change}
      warn={(v) => warn ?? (unusualWall(v) ? t.unusualWall : null)} />
  );

  if (shape.kind === 'rectangle') {
    return (
      <div className="add-room__row">
        {length(t.length, shape.lengthMm, (lengthMm) => onChange({ ...shape, lengthMm }))}
        {length(t.width, shape.widthMm, (widthMm) => onChange({ ...shape, widthMm }))}
      </div>
    );
  }

  if (shape.kind === 'l-shape') {
    const bad = lShapeMismatch(shape.wallsMm);
    const set = (i: number, mm: number) => onChange({ ...shape, wallsMm: shape.wallsMm.map((w, j) => (j === i ? mm : w)) });
    const [a, b, c, d] = shape.wallsMm as [number, number, number, number];
    return (
      <>
        <p className="add-room__lede">{t.lLede}</p>
        <div className="add-room__row">
          {shape.wallsMm.map((mm, i) => <div key={i}>{length(t.wall(wallLetter(i)), mm, (v) => set(i, v), bad.includes(i) ? t.lDoesntAddUp : null)}</div>)}
        </div>
        {bad.includes(4) && <p className="field__problem" role="alert">{t.lShouldBe('E', 'A', 'C', formatLength(a + c, unitSystem))}</p>}
        {bad.includes(5) && <p className="field__problem" role="alert">{t.lShouldBe('F', 'B', 'D', formatLength(b + d, unitSystem))}</p>}
      </>
    );
  }

  const problem = shapeProblem(shape);
  const setWall = (i: number, patch: Partial<{ lengthMm: number; cornerDeg: number }>) =>
    onChange({ ...shape, walls: shape.walls.map((w, j) => (j === i ? { ...w, ...patch } : w)) });
  return (
    <>
      <p className="add-room__lede">{t.wallsLede}</p>
      <ol className="shape-walls">
        {shape.walls.map((w, i) => (
          <li key={i} className="shape-walls__row" data-testid="wall-row">
            <span className="shape-walls__tag" aria-hidden="true">{wallLetter(i)}</span>
            {length(t.wallLength(wallLetter(i)), w.lengthMm, (lengthMm) => setWall(i, { lengthMm }))}
            <AngleField label={t.cornerAfter(wallLetter(i), wallLetter((i + 1) % shape.walls.length))} degrees={w.cornerDeg} onChange={(cornerDeg) => setWall(i, { cornerDeg })} />
            <button type="button" className="item-card__remove" aria-label={t.removeWall(wallLetter(i))} disabled={shape.walls.length <= MIN_WALLS}
              onClick={() => onChange({ ...shape, walls: shape.walls.filter((_, j) => j !== i) })}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </li>
        ))}
      </ol>
      <div>
        <Button icon={<PlusIcon />} disabled={shape.walls.length >= MAX_WALLS} onClick={() => onChange({ ...shape, walls: [...shape.walls, { lengthMm: 1000, cornerDeg: 90 }] })}>{t.addWall}</Button>
      </div>
      <ShapeProblemNote shape={shape} unitSystem={unitSystem} onChange={onChange} problem={problem} showOpen />
    </>
  );
}

/** ROOM-03.3 / 03.4: what's wrong with a wall-by-wall shape, with the one-click fix when there is one. */
export function ShapeProblemNote({ shape, unitSystem, onChange, problem = shapeProblem(shape), showOpen = false }: ShapeFieldsProps & { problem?: ReturnType<typeof shapeProblem>; showOpen?: boolean }) {
  if (shape.kind !== 'walls') return null;
  // ROOM-03.7: an open side is shown calmly, with the way back.
  if (shape.openSide && outline(shape).gapMm > CLOSE_GAP_MM && problem?.kind !== 'crossing') {
    // Calm by default: on the room screen an open side is just part of the room.
    if (!showOpen) return null;
    return (
      <div className="add-room__hint shape-problem" role="status">
        <p>{t.openNote}</p>
        <Button onClick={() => onChange({ ...shape, openSide: false })}>{t.notOpen}</Button>
      </div>
    );
  }
  if (!problem) return null;
  if (problem.kind === 'gap-small') {
    return (
      <div className="add-room__hint shape-problem" role="status">
        <p>{t.gapSmall(formatLength(problem.gapMm, unitSystem))}</p>
        <Button onClick={() => onChange(closeGap(shape))}>{t.closeGap}</Button>
      </div>
    );
  }
  if (problem.kind === 'gap-big') {
    return (
      <div className="shape-problem">
        <p className="field__problem" role="alert">{t.gapBig(formatLength(problem.gapMm, unitSystem))}</p>
        <Button onClick={() => onChange({ ...shape, openSide: true })}>{t.leaveOpen}</Button>
      </div>
    );
  }
  if (problem.kind === 'crossing') return <p className="field__problem" role="alert">{t.crossing(wallLetter(problem.walls[0]), wallLetter(problem.walls[1]))}</p>;
  return null;
}
