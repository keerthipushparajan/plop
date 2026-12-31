import { FEWEST_MARKS, matchPhoto, onPhoto, type Mark, type Match, type PhotoCamera, type Place } from './match';
import { placeOf, type RoomForPhotos } from './spots';

// PHOTO-01.3: does what was marked agree with the room's measurements? When it doesn't, find the
// one mark (or the one typed height) that explains it.

/** A mark on the photo, as shares of its width and height, so it fits any size of the same photo. */
export interface PhotoMark { spot: string; x: number; y: number }
export interface Size { width: number; height: number }
export type Trouble =
  | { kind: 'height'; of: 'ceiling' | string; mm: number; spots: string[] }
  | { kind: 'mark'; spots: string[] };
export interface Checked { camera: PhotoCamera; trouble: Trouble | null }

/** A mark may be this far off, against the photo's long side: room measurements are never perfect. */
const FINE = 0.0155;

interface Known extends Mark { spot: string }
const worst = (m: Match) => Math.max(...m.offPx);

export function checkPhoto(room: RoomForPhotos, marks: readonly PhotoMark[], size: Size, lens?: number): Checked | null {
  const known: Known[] = marks.flatMap((m) => { const place = placeOf(room, m.spot); return place ? [{ spot: m.spot, place, px: [m.x * size.width, m.y * size.height] as const }] : []; });
  const limit = FINE * Math.max(size.width, size.height), all = matchPhoto(known, size, lens);
  if (!all) return null;
  if (worst(all) <= limit) return { camera: all.camera, trouble: null };
  let best: { spots: string[]; match: Match; off: number } | null = null;
  // One mark at a time first, then everything that hangs on the same typed height.
  const heights = [...new Set(known.map((k) => heightOf(k.spot)))].flatMap((h) => (h ? [known.filter((k) => heightOf(k.spot) === h).map((k) => k.spot)] : []));
  for (const group of [known.map((k) => [k.spot]), heights.filter((g) => g.length > 1)]) {
    for (const spots of group) {
      const rest = known.filter((k) => !spots.includes(k.spot));
      const match = rest.length >= FEWEST_MARKS ? matchPhoto(rest, size, lens) : null;
      if (match && (!best || worst(match) < best.off)) best = { spots, match, off: worst(match) };
    }
    if (best && best.off <= limit) break;
  }
  if (!best || best.off > limit) return { camera: all.camera, trouble: { kind: 'mark', spots: [known[all.offPx.indexOf(worst(all))]!.spot] } };
  const of = heightOf(best.spots[0]!), mm = of && typedHeight(best.match.camera, known.filter((k) => best!.spots.includes(k.spot)), size, limit);
  if (!of || !mm) return { camera: best.match.camera, trouble: { kind: 'mark', spots: best.spots } };
  const base = of === 'ceiling' ? 0 : (placeOf(room, best.spots[0]!.replace(':top', ':bottom'))?.[2] ?? 0);
  return { camera: best.match.camera, trouble: { kind: 'height', of, mm: mm - base, spots: best.spots } };
}

/** The typed height a spot hangs on: the ceiling's, or an opening's (by its id). */
function heightOf(spot: string): string | null {
  const [kind, which, a, b] = spot.split(':');
  if (kind === 'corner') return a === 'ceiling' ? 'ceiling' : null;
  return b === 'top' ? which! : null;
}

/** How high these spots would have to be to land on their marks, or null when no height fits. */
function typedHeight(camera: PhotoCamera, marks: readonly Known[], size: Size, limit: number): number | null {
  let best = Infinity, mm = 0;
  for (let z = 300; z <= 7000; z += 10) {
    const off = Math.max(...marks.map((m) => { const p = onPhoto(camera, size, [m.place[0], m.place[1], z] as Place); return p ? Math.hypot(p[0] - m.px[0], p[1] - m.px[1]) : Infinity; }));
    if (off < best) { best = off; mm = z; }
  }
  return best <= limit ? mm : null;
}
