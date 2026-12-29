import { walls } from './geometry';
import { freeSpot, openingProblem } from './items';
import type { Curtain, Opening, RoomFile } from './schema';

// OPEN-05: copying a door, window or archway and pasting another just like it.

/** What was copied: the thing itself and its curtain, so pasting works even after it is changed or removed. */
export interface CopiedOpening { opening: Opening; curtain?: Curtain }

type PasteRoom = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'curtains'>;

/** Space left between the original and its copy, where the wall has it. */
const GAP_MM = 100;

export function copyOpening(room: PasteRoom, id: string): CopiedOpening | null {
  const opening = room.openings.find((o) => o.id === id);
  return opening ? { opening, curtain: room.curtains[id] } : null;
}

/**
 * OPEN-05.2: the copy goes on `wall` (or the original's own), in the first free spot after the
 * original's place, or on the next wall that has room. Null when no wall does.
 */
export function pasteOpening(room: PasteRoom, copied: CopiedOpening, id: string, wall?: number): Opening | null {
  const ws = walls(room.shape);
  const { opening } = copied;
  const first = Math.min(wall ?? opening.wall, ws.length - 1);
  for (let i = 0; i < ws.length; i += 1) {
    const w = ws[(first + i) % ws.length]!;
    const taken = room.openings.filter((o) => o.wall === w.index).map((o): [number, number] => [o.fromCornerMm, o.fromCornerMm + o.widthMm]);
    const wanted = w.index === opening.wall ? opening.fromCornerMm + opening.widthMm + GAP_MM : opening.fromCornerMm;
    // A tight wall may only have room without the gap.
    for (const gap of [GAP_MM, 0]) {
      const spot = { ...opening, id, wall: w.index, fromCornerMm: freeSpot(wanted, opening.widthMm, w.lengthMm, taken, gap), locked: false, hidden: false };
      if (!openingProblem(room, spot)) return spot;
    }
  }
  return null;
}

/** The room with the pasted opening, and its curtain, in it. */
export function withPasted<R extends PasteRoom>(room: R, opening: Opening, curtain?: Curtain): R {
  return { ...room, openings: [...room.openings, opening], curtains: curtain ? { ...room.curtains, [opening.id]: curtain } : room.curtains };
}
