import { describe, expect, it } from 'vitest';
import { behind, clearPhoto, intoFullSize } from './clear';
import { frameMask, guessFrame, type Frame } from './frame';
import { covered, layOver, lineUp, SURE_ENOUGH, type LineUp } from './lineUp';
import type { Pixels } from './blend';
import type { PhotoCamera } from './match';
import type { RoomForPhotos } from './spots';
import { paintMask } from './strokes';

// The same made-up hall as in photo.test.ts: three walls, open on the left, a door on wall c.
const door = { id: 'd', kind: 'door', wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2050, sillMm: 0, hinge: 'left', swing: 'in', hidden: false, locked: false, glass: false } as const;
const hall: RoomForPhotos = { shape: { kind: 'walls', drawn: true, openSide: true, walls: [{ lengthMm: 3000, cornerDeg: 90 }, { lengthMm: 1700, cornerDeg: 90 }, { lengthMm: 3000, cornerDeg: 90 }] }, ceilingMm: 2700, openings: [door] as unknown as RoomForPhotos['openings'] };
const w = 270, h = 480;
const inside: PhotoCamera = { at: [150, -850, 1500], turnDeg: -3, pitchDeg: -3, rollDeg: -0.8, focalPx: 0.42 * h };
const outside: PhotoCamera = { at: [-1900, -900, 1450], turnDeg: 2, pitchDeg: -4, rollDeg: 1.5, focalPx: 0.68 * h };
const COLOURS = [[214, 206, 192], [196, 186, 170], [226, 220, 208], [150, 112, 78], [240, 238, 232], [96, 74, 56]], AROUND = [120, 116, 110];

/** The empty hall as a photo: a skirting along the walls, planks on the floor, and light that fades. */
function photoOf(camera: PhotoCamera, frame: Frame | null): Pixels {
  const data = new Uint8ClampedArray(w * h * 4), seen = behind(hall, camera, w, h), within = frameMask(frame, w, h);
  for (let i = 0; i < w * h; i++) {
    const n = seen.which[i]!, u = seen.u[i]!, v = seen.v[i]!, on = n >= 0 && within[i]! > 0.5, c = on ? COLOURS[n]! : AROUND;
    const light = !on ? 1 : n < 3 ? (v < 100 ? 0.6 : 1 - v / 12000) : n === 3 ? (Math.floor(v / 140) % 2 ? 1 : 0.93) * (0.8 + u / 9000) : 1;
    for (let k = 0; k < 3; k++) data[i * 4 + k] = c[k]! * light;
    data[i * 4 + 3] = 255;
  }
  return { w, h, data };
}
/** A bright red thing standing in the photo. */
function withThing(p: Pixels, [x0, y0, x1, y1]: number[]): { photo: Pixels; mask: Uint8Array } {
  const data = p.data.slice(), mask = new Uint8Array(w * h);
  for (let y = Math.round(y0! * h); y < y1! * h; y++) for (let x = Math.round(x0! * w); x < x1! * w; x++) { const i = y * w + x; mask[i] = 1; data.set([210, 30, 30, 255], i * 4); }
  return { photo: { w, h, data }, mask };
}
/** How far off the filled dots are, on average, out of 255. */
function offBy(a: Uint8ClampedArray, truth: Uint8ClampedArray, mask: Uint8Array): number {
  let sum = 0, n = 0;
  mask.forEach((m, i) => { if (m) { n++; for (let k = 0; k < 3; k++) sum += Math.abs(a[i * 4 + k]! - truth[i * 4 + k]!) / 3; } });
  return sum / n;
}

describe('painting over things (PHOTO-03.2)', () => {
  it('PHOTO-03.2 strokes cover the same part of any size of the photo, and rubbing out takes paint away', () => {
    const line = { rub: false, size: 0.2, points: [[0.2, 0.5], [0.8, 0.5]] as [number, number][] };
    for (const k of [100, 400]) {
      const m = paintMask([line], k, k), share = m.reduce((a, b) => a + b, 0) / (k * k);
      expect(share).toBeCloseTo(0.6 * 0.2 + Math.PI * 0.01, 1);
      expect(m[(k / 2) * k + k / 2]).toBe(1);
      expect(m[(k / 4) * k + k / 2]).toBe(0);
    }
    expect(paintMask([line, { ...line, rub: true, points: [[0.5, 0.5]] }], 100, 100)[50 * 100 + 50]).toBe(0);
    // One dot at the very corner is fine, and so is a brush of no size.
    expect(paintMask([{ rub: false, size: 0, points: [[0, 0], [1, 1]] }], 10, 10)).toHaveLength(100);
    expect(paintMask([], 10, 10).some(Boolean)).toBe(false);
  });

  it.each([
    ['on the back wall', [0.4, 0.38, 0.55, 0.5], 6],
    ['where the wall meets the floor', [0.42, 0.5, 0.56, 0.72], 14],
    ['on the ceiling', [0.35, 0.08, 0.6, 0.2], 6],
  ] as const)('PHOTO-03.2 a thing %s goes, and what is behind it comes back', (_n, box, most) => {
    const truth = photoOf(inside, null), { photo, mask } = withThing(truth, [...box]);
    const { data } = clearPhoto(photo, mask, hall, inside, frameMask(null, w, h));
    expect(offBy(photo.data, truth.data, mask)).toBeGreaterThan(60);
    expect(offBy(data, truth.data, mask)).toBeLessThan(most);
  });

  it('PHOTO-03.2 dots away from the paint are not touched', () => {
    const truth = photoOf(inside, null), { photo, mask } = withThing(truth, [0.4, 0.38, 0.55, 0.5]);
    const { data, changed } = clearPhoto(photo, mask, hall, inside, frameMask(null, w, h));
    let n = 0;
    changed.forEach((c, i) => { if (!c) { n++; if (data[i * 4] !== photo.data[i * 4]) throw new Error(`dot ${i} changed`); } });
    expect(n).toBeGreaterThan(w * h * 0.9);
  });

  it('PHOTO-03.2 a thing outside the room, on the wall in front, goes too', () => {
    const frame = guessFrame(hall, outside, { width: w, height: h }), truth = photoOf(outside, frame), { photo, mask } = withThing(truth, [0, 0.4, 0.05, 0.55]);
    expect(offBy(clearPhoto(photo, mask, hall, outside, frameMask(frame, w, h)).data, truth.data, mask)).toBeLessThan(6);
  });

  it('PHOTO-03.2 in a big photo only the cleared part is replaced', () => {
    const full: Pixels = { w: 40, h: 60, data: new Uint8ClampedArray(40 * 60 * 4).map((_, i) => (i * 7) % 256) }, changed = new Float32Array(20 * 30);
    changed.fill(1, 0, 20 * 10);
    const out = intoFullSize(full, { w: 20, h: 30, data: new Uint8ClampedArray(20 * 30 * 4).fill(99), changed });
    expect([...out.slice(0, 3)]).toEqual([99, 99, 99]);
    expect(out.slice(40 * 30 * 4)).toEqual(full.data.slice(40 * 30 * 4));
  });
});

/** What another app might hand back: another size, moved or stretched, a little yellower, with the thing gone. */
function copyOf(p: Pixels, cw: number, ch: number, l: LineUp): Pixels {
  const data = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const u = ((x + 0.5) / cw - l[2]) / l[0], v = ((y + 0.5) / ch - l[5]) / l[4], X = Math.min(p.w - 1, Math.max(0, Math.floor(u * p.w))), Y = Math.min(p.h - 1, Math.max(0, Math.floor(v * p.h))), i = (Y * p.w + X) * 4, o = (y * cw + x) * 4;
    data[o] = p.data[i]! * 0.96; data[o + 1] = p.data[i + 1]! * 0.96; data[o + 2] = p.data[i + 2]! * 0.88; data[o + 3] = 255;
  }
  return { w: cw, h: ch, data };
}

describe('a copy emptied in another app (PHOTO-03.3)', () => {
  const truth = photoOf(inside, null), { photo, mask } = withThing(truth, [0.4, 0.5, 0.6, 0.75]);
  it.each([
    ['exactly in place', 270, 480, [1, 0, 0, 0, 1, 0]],
    ['made wider, so a strip is lost', 282, 502, [1.05, 0, -0.02, 0, 1, 0]],
    ['cropped to a shorter shape', 256, 384, [1, 0, 0, 0, 1.18, -0.09]],
    ['squeezed and moved a little', 300, 450, [0.99, 0, 0.012, 0, 1.01, -0.006]],
  ] as [string, number, number, LineUp][])('PHOTO-03.3 %s: it lines up again, in the photo\'s own colours', (_n, cw, ch, how) => {
    const copy = copyOf(truth, cw, ch, how), got = lineUp(photo, copy);
    expect(got.sure).toBeGreaterThan(SURE_ENOUGH);
    for (const [u, v] of [[0.1, 0.1], [0.9, 0.1], [0.5, 0.5], [0.1, 0.9], [0.9, 0.9]] as const) {
      expect(Math.abs(got.by[0] * u + got.by[1] * v + got.by[2] - (how[0] * u + how[2]))).toBeLessThan(0.012);
      expect(Math.abs(got.by[3] * u + got.by[4] * v + got.by[5] - (how[4] * v + how[5]))).toBeLessThan(0.012);
    }
    expect(offBy(layOver(photo, copy, got.by), truth.data, mask)).toBeLessThan(8);
  });

  it('PHOTO-03.3 a different picture is noticed', () => {
    const other = photoOf(outside, guessFrame(hall, outside, { width: w, height: h })), flat: Pixels = { w: 50, h: 50, data: new Uint8ClampedArray(50 * 50 * 4).fill(128) };
    expect(lineUp(photo, other).sure).toBeLessThan(SURE_ENOUGH);
    expect(lineUp(photo, flat).sure).toBeLessThan(SURE_ENOUGH);
  });

  it('PHOTO-03.4 what the copy misses is trimmed, and a copy in place is not', () => {
    expect(covered([1, 0, 0, 0, 1, 0])).toEqual([0, 0, 1, 1]);
    expect(covered([1.001, 0, -0.001, 0, 1, 0.002])).toEqual([0, 0, 1, 1]);
    const [x0, y0, x1, y1] = covered([1.05, 0, -0.01, 0, 1, 0]);
    expect(x0).toBeGreaterThan(0.01); expect(x0).toBeLessThan(0.03);
    expect(x1).toBeGreaterThan(0.94); expect(x1).toBeLessThan(0.96);
    expect(y0).toBeLessThan(0.02); expect(y1).toBeGreaterThan(0.98);
    // A copy with room to spare around the photo needs nothing trimmed.
    expect(covered([0.9, 0, 0.05, 0, 0.9, 0.05])).toEqual([0, 0, 1, 1]);
  });
});
