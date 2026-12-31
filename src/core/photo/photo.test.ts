import { describe, expect, it } from 'vitest';
import { blendIntoPhoto, type Layers } from './blend';
import { checkPhoto, type PhotoMark } from './check';
import { lensOf } from './exif';
import { frameMask, guessFrame, takenFromOutside } from './frame';
import { matchPhoto, onPhoto, type PhotoCamera } from './match';
import { placeOf, spotsFor, type RoomForPhotos } from './spots';

// A made-up hall: three walls, open on the left, with a door on wall c and a window on wall b.
const door = { id: 'd', kind: 'door', wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2050, sillMm: 0, hinge: 'left', swing: 'in', hidden: false, locked: false, glass: false } as const;
const window_ = { ...door, id: 'w', kind: 'window', wall: 1, fromCornerMm: 500, widthMm: 700, heightMm: 900, sillMm: 1100 } as const;
const hall: RoomForPhotos = {
  shape: { kind: 'walls', drawn: true, openSide: true, walls: [{ lengthMm: 3000, cornerDeg: 90 }, { lengthMm: 1700, cornerDeg: 90 }, { lengthMm: 3400, cornerDeg: 90 }] },
  ceilingMm: 2700, openings: [door, window_] as unknown as RoomForPhotos['openings'],
};
const size = { width: 2268, height: 4032 };
const LENS = 24 / 36;
const outside: PhotoCamera = { at: [-2100, -900, 1450], turnDeg: 2, pitchDeg: -4, rollDeg: 1.5, focalPx: 0.68 * 4032 };
const inside: PhotoCamera = { at: [150, -700, 1600], turnDeg: -4, pitchDeg: 1, rollDeg: -0.8, focalPx: 0.4 * 4032 };
/** Marks where the camera really sees the spots, each a few dots off, as a hand would. */
const marksFor = (room: RoomForPhotos, camera: PhotoCamera, spots: string[], shaky = 0): PhotoMark[] => spots.map((spot, i) => {
  const p = onPhoto(camera, size, placeOf(room, spot)!)!;
  return { spot, x: (p[0] + shaky * Math.sin(i * 2.3)) / size.width, y: (p[1] + shaky * Math.cos(i * 1.7)) / size.height };
});
const FIVE = ['corner:1:floor', 'corner:2:floor', 'corner:0:floor', 'opening:d:end:bottom', 'opening:d:end:top'];

describe('finding where a photo was taken from (PHOTO-01)', () => {
  it.each([['outside', outside, LENS, FIVE], ['inside', inside, 14 / 36, ['corner:1:ceiling', 'corner:2:ceiling', 'corner:1:floor', 'corner:2:floor', 'opening:d:end:bottom', 'opening:d:end:top']]] as const)('PHOTO-01.1 from %s: every edge of the room lands within a few dots', (_n, camera, lens, spots) => {
    const m = matchPhoto(marksFor(hall, camera, [...spots]).map((k) => ({ place: placeOf(hall, k.spot)!, px: [k.x * size.width, k.y * size.height] })), size, lens)!;
    expect(Math.max(...m.offPx)).toBeLessThan(12);
    m.camera.at.forEach((v, i) => expect(Math.abs(v - camera.at[i]!)).toBeLessThan(90));
    for (const s of spotsFor(hall, 1)) {
      const a = onPhoto(camera, size, placeOf(hall, s.id)!), b = onPhoto(m.camera, size, placeOf(hall, s.id)!);
      if (a && a[0] > 0 && a[0] < size.width && a[1] > 0 && a[1] < size.height) expect(Math.hypot(a[0] - b![0], a[1] - b![1]), s.id).toBeLessThan(25);
    }
  });
  it('PHOTO-01.1 works without knowing the lens, and with only four spots', () => {
    const m = checkPhoto(hall, marksFor(hall, outside, FIVE.slice(1), 4), size)!;
    expect(m.trouble).toBeNull();
  });
  it('PHOTO-01.1 fewer than four spots is not enough', () => {
    expect(checkPhoto(hall, marksFor(hall, outside, FIVE.slice(0, 3)), size, LENS)).toBeNull();
  });
  it('PHOTO-01.3 shaky hands are fine', () => {
    expect(checkPhoto(hall, marksFor(hall, outside, FIVE, 12), size, LENS)!.trouble).toBeNull();
  });
  it('PHOTO-01.3 one dot in the wrong place is named', () => {
    const marks = marksFor(hall, inside, ['corner:1:ceiling', 'corner:2:ceiling', 'corner:1:floor', 'corner:2:floor', 'opening:d:end:bottom', 'opening:d:end:top']);
    marks[2]!.x += 0.12;
    expect(checkPhoto(hall, marks, size, 14 / 36)!.trouble).toEqual({ kind: 'mark', spots: ['corner:1:floor'] });
  });
  it('PHOTO-01.3 a door typed too short is found, with the height it seems to have', () => {
    const typed = { ...hall, openings: hall.openings.map((o) => (o.id === 'd' ? { ...o, heightMm: 1650 } : o)) };
    const got = checkPhoto(typed, marksFor(hall, outside, FIVE), size, LENS)!.trouble;
    expect(got).toMatchObject({ kind: 'height', of: 'd' });
    expect(Math.abs((got as { mm: number }).mm - 2050)).toBeLessThan(40);
  });
});

describe('the spots to ask for (PHOTO-01.5)', () => {
  it('names them as seen from inside, facing the wall', () => {
    const spots = spotsFor(hall, 1);
    expect(spots.slice(0, 2).map((s) => placeOf(hall, s.id))).toEqual([[3000, 0, 0], [expect.closeTo(3000, 3), -1700, 0]]);
    expect(spots.find((s) => s.name.what === 'nearEnd' && s.name.side === 'left')!.id).toBe('corner:0:floor');
    expect(spots.find((s) => s.name.what === 'nearEnd' && s.name.side === 'right')!.id).toBe('corner:end:floor');
    const near = spots.find((s) => s.name.what === 'opening' && s.name.openingId === 'd' && s.name.edge === 'near')!;
    expect(placeOf(hall, near.id)![0]).toBeCloseTo(3000 - 300 - 900, 3);
  });
  it('an opening that was removed has no place any more', () => {
    expect(placeOf({ ...hall, openings: [] }, 'opening:d:end:top')).toBeNull();
    expect(checkPhoto({ ...hall, openings: [] }, marksFor(hall, outside, FIVE), size, LENS)).toBeNull();
  });
});

describe('what is in front (PHOTO-01.6)', () => {
  it('from outside, the guess is the edge of the open side, cut to the photo', () => {
    expect(takenFromOutside(hall, outside)).toBe(true);
    const f = guessFrame(hall, outside, size), a = onPhoto(outside, size, [0, 0, 0])!;
    expect(f.every(([x, y]) => x >= -1e-9 && x <= 1 + 1e-9 && y >= -1e-9 && y <= 1 + 1e-9)).toBe(true);
    expect(f.some(([x, y]) => Math.hypot(x - a[0] / size.width, y - a[1] / size.height) < 0.001)).toBe(true);
  });
  it('a photo from inside has nothing in front', () => expect(takenFromOutside(hall, inside)).toBe(false));
  it('covers dots by how much of them is inside the frame', () => {
    const m = frameMask([[0.25, 0], [1, 0], [1, 0.5], [0.25, 0.5]], 10, 10);
    expect([m[0], m[2], m[5], m[95]].map((v) => +v!.toFixed(2))).toEqual([0, 0.5, 1, 0]);
  });
});

describe('the lens written in a photo', () => {
  it('reads only the 35 mm number, and nothing from a photo without one', () => {
    const b = [0xff, 0xd8, 0xff, 0xe1, 0, 52, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x87, 0x69, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 1, 0xa4, 0x05, 0, 3, 0, 0, 0, 1, 0, 24, 0, 0, 0, 0, 0, 0];
    expect(lensOf(Uint8Array.from(b))).toBe(24);
    expect(lensOf(Uint8Array.from(b.slice(0, 40)))).toBeNull();
    expect(lensOf(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  });
});

describe('putting the design into the photo (REND-03.4)', () => {
  const w = 40, h = 40, n = w * h;
  const photo = { w: 80, h: 80, data: new Uint8ClampedArray(80 * 80 * 4).map((_, i) => (i % 4 === 3 ? 255 : 120 + ((i >> 2) % 5))) };
  const layers = (): Layers => ({ w, h, picture: new Uint8ClampedArray(n * 4).map((_, i) => [200, 60, 20, 255][i % 4]!), fresh: new Float32Array(n), light: new Float32Array(n).fill(1), bare: new Float32Array(n).fill(1) });
  const at = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * 80 + x) * 4, (y * 80 + x) * 4 + 3)];
  it('nothing changed gives the photo back', () => {
    const out = blendIntoPhoto(photo, layers(), null);
    expect(Math.max(...out.map((v, i) => Math.abs(v - photo.data[i]!)))).toBeLessThanOrEqual(1);
  });
  it('new things show, what is outside the frame never changes, and shadows fall on what stays', () => {
    const l = layers();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x < 20) l.fresh[y * w + x] = 1; if (x > 30) l.light[y * w + x] = 0.5; }
    const out = blendIntoPhoto(photo, l, [[0, 0], [1, 0], [1, 0.5], [0, 0.5]]);
    expect(at(out, 10, 10)[0]).toBeGreaterThan(180);
    expect(at(out, 10, 10)[2]).toBeLessThan(40);
    expect(at(out, 10, 70)).toEqual(at(photo.data, 10, 70));
    expect(at(out, 74, 10)[0]).toBeLessThan(at(photo.data, 74, 10)[0]! - 20);
  });
});
