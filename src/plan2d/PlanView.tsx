import type { KeyboardEvent } from 'react';
import { bounds, onWall, outline, wallLetter, walls, type Point, type Wall } from '../core/room/geometry';
import type { RoomShape } from '../core/room/schema';
import type { UnitSystem } from '../core/settings';
import { formatPlanLength } from '../core/units';
import './plan.css';

// The 2D floor plan (VIEW-01). It only reads the room and reports clicks; it holds no state
// of its own (CLAUDE.md 5). Plan coordinates have y pointing up, SVG has y pointing down,
// so every point is drawn at (x, -y). Everything is in millimetres; the viewBox scales it.

export type PlanSelection = { kind: 'wall'; index: number } | { kind: 'floor' } | { kind: 'ceiling' } | null;

interface PlanViewProps {
  shape: RoomShape;
  unitSystem: UnitSystem;
  /** 'all' while adding a room; 'selected' on the room screen (calm by default). */
  lengths: 'all' | 'selected' | 'none';
  selection?: PlanSelection;
  onSelect?: (selection: PlanSelection) => void;
  /** A small drawing for room cards: no grid, labels or clicks. */
  thumbnail?: boolean;
  label: string;
}

const svg = (p: Point) => `${p[0]},${-p[1]}`;
const WALL_DRAWN_MM = 200; // drawn twice as thick and half covered by the floor, so it sits outside

export function PlanView({ shape, unitSystem, lengths, selection = null, onSelect, thumbnail = false, label }: PlanViewProps) {
  const { corners, end, gapMm } = outline(shape);
  const ws = walls(shape);
  const box = bounds([...corners, end]);
  const margin = thumbnail ? 250 : 950;
  const width = box.maxX - box.minX + margin * 2;
  const height = box.maxY - box.minY + margin * 2;
  const font = Math.max(140, Math.min(220, (box.maxX - box.minX) / 22));
  const points = corners.map(svg).join(' ');
  const isWall = (i: number) => selection?.kind === 'wall' && selection.index === i;
  const select = (s: PlanSelection) => onSelect?.(selection && s && JSON.stringify(s) === JSON.stringify(selection) ? null : s);
  const keySelect = (s: PlanSelection) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(s); } };

  return (
    <svg
      className={`plan${thumbnail ? ' plan--thumb' : ''}`}
      viewBox={`${box.minX - margin} ${-box.maxY - margin} ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      role={thumbnail ? undefined : 'img'}
      aria-label={thumbnail ? undefined : label}
      aria-hidden={thumbnail || undefined}
      data-testid={thumbnail ? 'plan-thumb' : 'plan'}
    >
      {!thumbnail && <Grid x={box.minX - margin} y={-box.maxY - margin} width={width} height={height} />}
      {gapMm > 0.5
        ? <polyline points={`${points} ${svg(end)}`} className="plan__walls" strokeWidth={WALL_DRAWN_MM} />
        : <polygon points={points} className="plan__walls" strokeWidth={WALL_DRAWN_MM} />}
      <polygon
        points={points}
        className={`plan__floor${selection?.kind === 'floor' ? ' is-selected' : ''}`}
        onClick={onSelect ? () => select({ kind: 'floor' }) : undefined}
      />
      {gapMm > 0.5 && <line x1={end[0]} y1={-end[1]} x2={corners[0]![0]} y2={-corners[0]![1]} className="plan__gap" />}
      {!thumbnail && ws.map((w) => (
        <WallMarks
          key={w.index}
          wall={w}
          font={font}
          selected={isWall(w.index)}
          showLength={lengths === 'all' || (lengths === 'selected' && isWall(w.index))}
          unitSystem={unitSystem}
          onClick={onSelect ? () => select({ kind: 'wall', index: w.index }) : undefined}
          onKeyDown={onSelect ? keySelect({ kind: 'wall', index: w.index }) : undefined}
        />
      ))}
    </svg>
  );
}

function Grid({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const step = 500;
  const lines = [];
  for (let gx = Math.ceil(x / step) * step; gx < x + width; gx += step) lines.push(<line key={`x${gx}`} x1={gx} y1={y} x2={gx} y2={y + height} />);
  for (let gy = Math.ceil(y / step) * step; gy < y + height; gy += step) lines.push(<line key={`y${gy}`} x1={x} y1={gy} x2={x + width} y2={gy} />);
  return <g className="plan__grid" aria-hidden="true">{lines}</g>;
}

interface WallMarksProps {
  wall: Wall;
  font: number;
  selected: boolean;
  showLength: boolean;
  unitSystem: UnitSystem;
  onClick?: () => void;
  onKeyDown?: (e: KeyboardEvent) => void;
}

function WallMarks({ wall, font, selected, showLength, unitSystem, onClick, onKeyDown }: WallMarksProps) {
  const letter = wallLetter(wall.index);
  const mid = wall.lengthMm / 2;
  const tag = onWall(wall, mid, 360);
  const outside = (t: number, d: number) => onWall(wall, t, -d);
  const dimA = outside(0, 300);
  const dimB = outside(wall.lengthMm, 300);
  const text = outside(mid, 480);
  const angle = (Math.atan2(-wall.along[1], wall.along[0]) * 180) / Math.PI;
  const upright = angle > 90 || angle < -90 ? angle + 180 : angle;
  return (
    <g className={`plan__wall${selected ? ' is-selected' : ''}`}>
      <polygon
        points={[onWall(wall, 0, -130), onWall(wall, wall.lengthMm, -130), onWall(wall, wall.lengthMm, 130), onWall(wall, 0, 130)].map(svg).join(' ')}
        className="plan__wall-hit"
        onClick={onClick}
        onKeyDown={onKeyDown}
        tabIndex={onClick ? 0 : undefined}
        role={onClick ? 'button' : undefined}
        aria-label={`Wall ${letter}`}
        aria-pressed={onClick ? selected : undefined}
        data-testid={`wall-${letter}`}
      />
      {selected && <line x1={outside(0, 100)[0]} y1={-outside(0, 100)[1]} x2={outside(wall.lengthMm, 100)[0]} y2={-outside(wall.lengthMm, 100)[1]} className="plan__wall-selected" />}
      {showLength && (
        <g className="plan__dimension" aria-hidden="true">
          <line x1={dimA[0]} y1={-dimA[1]} x2={dimB[0]} y2={-dimB[1]} />
          <text x={text[0]} y={-text[1]} fontSize={font} transform={`rotate(${upright} ${text[0]} ${-text[1]})`} data-testid={`length-${letter}`}>
            {formatPlanLength(wall.lengthMm, unitSystem)}
          </text>
        </g>
      )}
      <g className="plan__tag" aria-hidden="true">
        <circle cx={tag[0]} cy={-tag[1]} r={font * 0.85} />
        <text x={tag[0]} y={-tag[1]} fontSize={font}>{letter}</text>
      </g>
    </g>
  );
}
