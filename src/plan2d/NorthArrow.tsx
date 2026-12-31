import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { facingFromArrow } from '../core/room/harmony';
import { compassPoint, northOnPlan } from '../core/room/light';
import type { RoomShape } from '../core/room/schema';
import type { DragPhase } from './PlanView';
import { planStrings } from './strings';

interface NorthArrowProps {
  x: number;
  y: number;
  font: number;
  shape: RoomShape;
  wallAFacesDeg: number;
  onTurn?: (wallAFacesDeg: number, phase: DragPhase) => void;
  onPress?: () => void;
}

/** Pointer travel (in screen pixels) before a press counts as turning it. */
const TURN_START_PX = 4;

/**
 * ROOM-09.3: a small arrow pointing north, in the plan's top right corner. HARM-01.1: on the
 * room screen it can be dragged round (or turned with the arrow keys), in 45° steps.
 */
export function NorthArrow({ x, y, font, shape, wallAFacesDeg, onTurn, onPress }: NorthArrowProps) {
  const drag = useRef<{ x: number; y: number; started: boolean; pointer: number; last: number } | null>(null);
  const turnDeg = northOnPlan(shape, wallAFacesDeg);
  const r = font * 1.1;
  const letter = (turnDeg * Math.PI) / 180;

  const move = (e: PointerEvent<SVGGElement>, done: boolean) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    e.stopPropagation();
    if (done) drag.current = null;
    if (!d.started && !done && Math.hypot(e.clientX - d.x, e.clientY - d.y) >= TURN_START_PX) d.started = true;
    if (!d.started) { if (done && e.type === 'pointerup') onPress?.(); return; }
    // The arrow follows the pointer round its own middle; clockwise from straight up.
    const box = e.currentTarget.querySelector('circle')!.getBoundingClientRect();
    if (e.type !== 'pointercancel') d.last = facingFromArrow(shape, (Math.atan2(e.clientX - (box.left + box.width / 2), box.top + box.height / 2 - e.clientY) * 180) / Math.PI);
    onTurn?.(d.last, done ? 'end' : 'move');
  };
  const down = (e: PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    drag.current = { x: e.clientX, y: e.clientY, started: false, pointer: e.pointerId, last: wallAFacesDeg };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPress?.(); }
    const step = e.key === 'ArrowRight' ? 45 : e.key === 'ArrowLeft' ? -45 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    onTurn?.(facingFromArrow(shape, turnDeg + step), 'end');
  };
  const turns = onTurn
    ? { role: 'button', tabIndex: 0, 'aria-label': planStrings.north(planStrings.compass[compassPoint(wallAFacesDeg)]), onPointerDown: down, onPointerMove: (e: PointerEvent<SVGGElement>) => move(e, false), onPointerUp: (e: PointerEvent<SVGGElement>) => move(e, true), onPointerCancel: (e: PointerEvent<SVGGElement>) => move(e, true), onKeyDown: key }
    : { 'aria-hidden': true as const };
  return (
    <g className={`plan__north${onTurn ? ' plan__north--turns' : ''}`} data-testid="north-arrow" data-turn={Math.round(turnDeg)} {...turns}>
      <circle cx={x} cy={y} r={r * 2.1} />
      <path transform={`translate(${x} ${y}) rotate(${turnDeg})`} d={`M0 ${-r}L${r * 0.5} ${r * 0.7}L0 ${r * 0.35}L${-r * 0.5} ${r * 0.7}Z`} />
      <text x={x + Math.sin(letter) * r * 1.65} y={y - Math.cos(letter) * r * 1.65} fontSize={font * 0.85}>n</text>
    </g>
  );
}
