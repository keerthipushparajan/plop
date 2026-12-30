// PHOTO-01: where a photo was taken from, worked out from a few room points marked on it. The
// points' real places are known from the room's own measurements, so this is plain geometry:
// find the camera whose picture of those points lands closest to the marks (least squares).
// Room places are plan coordinates with heights, [x, y, up] in mm; marks are pixels from the
// photo's top left corner.

export type Place = readonly [number, number, number];
export interface Mark { place: Place; px: readonly [number, number] }
export interface PhotoCamera {
  at: Place;
  /** Which way it looks (degrees anticlockwise from plan x), up or down, and tilted sideways. */
  turnDeg: number; pitchDeg: number; rollDeg: number;
  /** The lens: focal length in pixels of this photo. */
  focalPx: number;
}
export interface Match { camera: PhotoCamera; /** How far each mark is from where the room says it is, in pixels. */ offPx: number[] }

const DEG = Math.PI / 180;
type Free = [number, number, number, number, number, number, number];

/** The same camera as the reveal wants it: a place to look at, and how tall its view is. */
export const viewOf = (c: PhotoCamera, size: { height: number }) => ({ at: c.at, to: axes(c).forward.map((f, i) => c.at[i]! + f * 2000) as unknown as Place, fov: (2 * Math.atan(size.height / 2 / c.focalPx)) / DEG, rollDeg: c.rollDeg });

/** The camera's right, up and forward directions. */
export function axes(c: Pick<PhotoCamera, 'turnDeg' | 'pitchDeg' | 'rollDeg'>): { right: Place; up: Place; forward: Place } {
  const t = c.turnDeg * DEG, p = c.pitchDeg * DEG, r = c.rollDeg * DEG;
  const forward: Place = [Math.cos(t) * Math.cos(p), Math.sin(t) * Math.cos(p), Math.sin(p)];
  const level: Place = [Math.sin(t), -Math.cos(t), 0], above: Place = [-Math.cos(t) * Math.sin(p), -Math.sin(t) * Math.sin(p), Math.cos(p)];
  const mix = (a: Place, b: Place, x: number, y: number): Place => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
  return { right: mix(level, above, Math.cos(r), Math.sin(r)), up: mix(above, level, Math.cos(r), -Math.sin(r)), forward };
}

/** Where a place in the room lands on the photo, or null when it is behind the camera. */
export function onPhoto(c: PhotoCamera, size: { width: number; height: number }, place: Place): [number, number] | null {
  const { right, up, forward } = axes(c), d = [place[0] - c.at[0], place[1] - c.at[1], place[2] - c.at[2]] as const;
  const dot = (a: Place) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], deep = dot(forward);
  if (deep < 1) return null;
  return [size.width / 2 + (c.focalPx * dot(right)) / deep, size.height / 2 - (c.focalPx * dot(up)) / deep];
}

const cameraOf = (v: Free, long: number): PhotoCamera => ({ at: [v[0] * 1000, v[1] * 1000, v[2] * 1000], turnDeg: v[3] / DEG, pitchDeg: v[4] / DEG, rollDeg: v[5] / DEG, focalPx: Math.exp(v[6]) * long });

/** Fewer marks than this can't pin the camera down. */
export const FEWEST_MARKS = 4;
/** A 1x phone lens, against the photo's long side; used as a gentle hint, and to start from. */
const USUAL_LENS = 0.68;

/**
 * The camera that took the photo. `lens` is the focal length against the photo's long side when
 * the photo itself says so (its 35 mm equivalent / 36); otherwise a usual phone lens is hinted.
 */
export function matchPhoto(marks: readonly Mark[], size: { width: number; height: number }, lens?: number): Match | null {
  if (marks.length < FEWEST_MARKS) return null;
  const long = Math.max(size.width, size.height), hint = Math.log(lens ?? USUAL_LENS), trust = lens ? 0.15 : 0.02;
  const offs = (v: Free): number[] => {
    const c = cameraOf(v, long), out: number[] = [];
    for (const m of marks) { const q = onPhoto(c, size, m.place); if (q) out.push((q[0] - m.px[0]) / long, (q[1] - m.px[1]) / long); else out.push(3, 3); }
    out.push((v[6] - hint) * trust, v[5] * 0.005);
    return out;
  };
  const sum = (r: number[]) => r.reduce((s, x) => s + x * x, 0);
  const settle = (start: Free): { v: Free; cost: number } => {
    let v = start, r = offs(v), cost = sum(r), damp = 1e-2;
    for (let round = 0; round < 60 && damp < 1e8; round++) {
      const J = v.map((_, k) => { const n = [...v] as Free; n[k]! += 1e-5; return offs(n).map((x, i) => (x - r[i]!) / 1e-5); });
      const A = J.map((a) => J.map((b) => a.reduce((s, x, i) => s + x * b[i]!, 0))), g = J.map((a) => a.reduce((s, x, i) => s + x * r[i]!, 0));
      const step = solve(A.map((row, i) => row.map((x, j) => (i === j ? x * (1 + damp) + 1e-12 : x))), g.map((x) => -x));
      if (!step) { damp *= 10; continue; }
      const next = v.map((x, i) => x + step[i]!) as Free, nr = offs(next), nc = sum(nr);
      if (nc < cost) { const small = cost - nc < 1e-14; v = next; r = nr; cost = nc; damp = Math.max(1e-9, damp / 8); if (small) break; } else damp *= 6;
    }
    return { v, cost };
  };
  const xs = marks.map((m) => m.place[0] / 1000), ys = marks.map((m) => m.place[1] / 1000);
  const mid = [xs.reduce((a, b) => a + b) / xs.length, ys.reduce((a, b) => a + b) / ys.length] as const;
  let best: { v: Free; cost: number } | null = null;
  // From all round the marked points, near and far: a wrong start can settle in a wrong place.
  for (let k = 0; k < 12; k++) for (const far of [1.5, 3.5, 7]) for (const tip of [-0.15, 0.15]) {
    const a = (k * Math.PI) / 6, got = settle([mid[0] - Math.cos(a) * far, mid[1] - Math.sin(a) * far, 1.5, a, tip, 0, hint]);
    // A photo is taken by a person standing in a home, not from under the floor.
    if (got.v[2] < 0.05 || Math.abs(got.v[4]) > 1.5) continue;
    if (!best || got.cost < best.cost) best = got;
  }
  if (!best) return null;
  const camera = cameraOf(best.v, long);
  return { camera, offPx: marks.map((m) => { const q = onPhoto(camera, size, m.place); return q ? Math.hypot(q[0] - m.px[0], q[1] - m.px[1]) : Infinity; }) };
}

/** Solves a small set of linear equations, or null when they don't have one answer. */
function solve(a: number[][], b: number[]): number[] | null {
  const n = b.length, m = a.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let top = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[top]![c]!)) top = r;
    if (Math.abs(m[top]![c]!) < 1e-18) return null;
    [m[c], m[top]] = [m[top]!, m[c]!];
    for (let r = c + 1; r < n; r++) { const f = m[r]![c]! / m[c]![c]!; for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!; }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = m[r]![n]!; for (let k = r + 1; k < n; k++) s -= m[r]![k]! * x[k]!; x[r] = s / m[r]![r]!; }
  return x;
}
