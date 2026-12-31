import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeckRoom } from '../../../core/deck/describe';
import type { EarlierSpot as Spot } from '../../../core/deck/story';
import type { Point } from '../../../core/room/geometry';
import { hangOnWall } from '../../../core/room/mount';
import { keepInside, settle } from '../../../core/room/keepInside';
import { snapPlacement, tidyTurn, type ShownProduct } from '../../../core/room/products';
import type { PlacedProduct, RoomFile } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { PlanView } from '../../../plan2d/PlanView';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { isTyping } from '../../typing';
import { deckStrings as t } from './strings';

interface Props {
  room: RoomFile;
  deckRoom: DeckRoom;
  unitSystem: UnitSystem;
  /** What was there before plop. began noting. */
  products: readonly PlacedProduct[];
  shown: (placed: readonly PlacedProduct[]) => ShownProduct[];
  onAdd: (spot: Omit<Spot, 'id'>) => void;
  onClose: () => void;
}

const STEP_MM = 50;

/** DECK-01.3: where a product stood before, by dragging it on the plan. */
export function EarlierSpot({ room, deckRoom, unitSystem, products, shown, onAdd, onClose }: Props) {
  const [spot, setSpot] = useState<PlacedProduct>(() => products[0]!);
  const grab = useRef<Point>([0, 0]);
  const f = deckRoom.look(spot.productId);
  /** Walls are solid here too, and a wall thing stays on the walls. */
  const put = useCallback((p: PlacedProduct, at: Point, snap: boolean): PlacedProduct => {
    const size = deckRoom.look(p.productId);
    if (p.mount === 'wall') { const hung = hangOnWall(room.shape, at, size); return hung ? { ...p, xMm: hung.at[0], yMm: hung.at[1], turnDeg: hung.turnDeg } : p; }
    const inside = keepInside(room.shape, at, p.turnDeg, size), [x, y] = snap ? keepInside(room.shape, snapPlacement(room.shape, inside, p.turnDeg, size).at, p.turnDeg, size) : inside;
    return { ...p, xMm: x, yMm: y };
  }, [deckRoom, room.shape]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key];
      if (!by || isTyping(e.target)) return;
      e.preventDefault();
      setSpot((s) => put(s, [s.xMm + by[0] * STEP_MM, s.yMm + by[1] * STEP_MM], false));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [put]);
  const is = products.find((p) => p.id === spot.id)!, moved = Math.hypot(is.xMm - spot.xMm, is.yMm - spot.yMm) >= 10 || is.turnDeg !== spot.turnDeg;
  return (
    <Dialog title={t.spotTitle} onClose={onClose} className="earlier-spot">
      <div className="earlier-spot__pick" role="group" aria-label={t.whichProduct}>
        {products.map((p) => <button key={p.id} type="button" className="deck-chip" aria-pressed={p.id === spot.id} onClick={() => setSpot(p)}>{deckRoom.look(p.productId).name}</button>)}
      </div>
      <div className="earlier-spot__plan" data-testid="earlier-plan">
        <PlanView shape={room.shape} unitSystem={unitSystem} lengths="none" label={t.spotPlan} contents={room} products={shown([{ ...spot, hidden: false }])} selection={{ kind: 'product', id: spot.id }}
          onDragProduct={(_id, p, phase, alt) => {
            if (phase === 'start') { grab.current = [spot.xMm - p[0], spot.yMm - p[1]]; return; }
            setSpot((s) => put(s, [p[0] + grab.current[0], p[1] + grab.current[1]], !alt));
          }} />
      </div>
      <p>{t.spotNote}</p>
      <div className="dialog__actions">
        {spot.mount !== 'wall' && !f.round && <Button className="earlier-spot__turn" onClick={() => setSpot((s) => settle(room.shape, { ...s, turnDeg: tidyTurn(s.turnDeg + 90) }, f))}>{t.turn}</Button>}
        <Button onClick={onClose}>{t.cancel}</Button>
        <Button variant="main" disabled={!moved} onClick={() => onAdd({ placedId: spot.id, xMm: spot.xMm, yMm: spot.yMm, turnDeg: spot.turnDeg, fromFloorMm: spot.fromFloorMm })}>{t.add}</Button>
      </div>
    </Dialog>
  );
}
