import { BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, MeshToonMaterial, QuadraticBezierCurve3, Quaternion, SphereGeometry, TubeGeometry, Vector3, type Texture } from 'three';
import { arrangeFlowers, type FlowerStem, type VaseOpening } from '../core/room/flowers';
import type { FlowerKind, Flowers } from '../core/room/schema';

// PLACE-11.3: cartoon flowers, built from soft rounded petals like the rest of the cartoons.
// Everything of one bunch is merged into two meshes (the flowers, coloured point by point, and
// their ink outline), so a dressed vase costs the graphics about as much as one more product.
// Coordinates are the vase's own millimetres: x right, y up, z front (core/room/flowers.ts).

const STEM = '#5E8A4C';
const LEAF = '#6B9A58';
const STRAW_STEM = '#B99C62';
const DAISY_MIDDLE = '#EDB02E';
const MOUTH = '#4A3218';

const rad = (deg: number) => (deg * Math.PI) / 180;
const shade = (hex: string, by: number) => { const c = new Color(hex); return by < 0 ? c.multiplyScalar(1 + by) : c.lerp(new Color('#ffffff'), by); };

/** A move, a turn (degrees, applied x then y then z) and a size, as one step. */
const step = (at: [number, number, number], turn: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1]) =>
  new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(rad(turn[0]), rad(turn[1]), rad(turn[2]), 'YXZ')), new Vector3(...size));

/** Collects coloured shapes into one geometry, and the same shapes pushed out by `inkMm` for the outline. */
class Bunch {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private ink: number[] = [];
  private index: number[] = [];
  private inkIndex: number[] = [];
  constructor(private readonly inkMm: number) {}

  add(shape: BufferGeometry, m: Matrix4, colour: Color, outlined = true) {
    const g = shape.clone().applyMatrix4(m);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const first = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)], out = [n.getX(i), n.getY(i), n.getZ(i)];
      for (let k = 0; k < 3; k++) { this.pos.push(at[k]!); this.nor.push(out[k]!); this.ink.push(at[k]! + out[k]! * this.inkMm); }
      this.col.push(colour.r, colour.g, colour.b);
    }
    for (let i = 0; i < g.index!.count; i++) { const v = first + g.index!.getX(i); this.index.push(v); if (outlined) this.inkIndex.push(v); }
    g.dispose();
  }

  done(): { body: BufferGeometry; hull: BufferGeometry } {
    const attr = (list: number[]) => new BufferAttribute(new Float32Array(list), 3);
    const body = new BufferGeometry();
    body.setAttribute('position', attr(this.pos));
    body.setAttribute('normal', attr(this.nor));
    body.setAttribute('color', attr(this.col));
    body.setIndex(this.index);
    const hull = new BufferGeometry();
    hull.setAttribute('position', attr(this.ink));
    hull.setIndex(this.inkIndex);
    body.userData.kept = hull.userData.kept = true;
    return { body, hull };
  }
}

// One soft ball, stretched into every petal, leaf and tuft.
const ball = new SphereGeometry(0.5, 10, 7);

/** The bloom's own frame: y is the way it looks, at the top of its stem. */
function bloomFrame(s: FlowerStem, facing: Vector3): Matrix4 {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), facing).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rad(s.spinDeg)));
  return new Matrix4().compose(new Vector3(...s.to), q, new Vector3(1, 1, 1));
}

/** Petals in a ring: turned round the middle, `r` out, `y` up, leaning out by `lean` degrees. */
function ring(b: Bunch, frame: Matrix4, count: number, startDeg: number, r: number, y: number, lean: number, size: [number, number, number], colour: Color) {
  for (let i = 0; i < count; i++) {
    b.add(ball, frame.clone().multiply(step([0, 0, 0], [0, startDeg + (i * 360) / count, 0])).multiply(step([0, y, r], [lean, 0, 0], size)), colour);
  }
}

const up = new Vector3(0, 1, 0);

function bloom(b: Bunch, kind: FlowerKind, s: FlowerStem, d: number, hex: string) {
  const facing = new Vector3(...s.facing);
  switch (kind) {
    case 'roses': {
      const f = bloomFrame(s, facing);
      ring(b, f, 5, 0, d * 0.27, d * 0.02, 42, [d * 0.5, d * 0.52, d * 0.16], new Color(hex));
      ring(b, f, 4, 40, d * 0.16, d * 0.12, 16, [d * 0.4, d * 0.46, d * 0.14], shade(hex, 0.12));
      b.add(ball, f.clone().multiply(step([0, d * 0.16, 0], [0, 0, 0], [d * 0.26, d * 0.42, d * 0.26])), shade(hex, -0.3));
      break;
    }
    case 'tulips': {
      const f = bloomFrame(s, facing.lerp(up, 0.6).normalize());
      ring(b, f, 3, 60, d * 0.17, d * 0.5, -5, [d * 0.62, d * 1.15, d * 0.3], shade(hex, -0.14));
      ring(b, f, 3, 0, d * 0.21, d * 0.42, -3, [d * 0.66, d * 1.05, d * 0.3], new Color(hex));
      break;
    }
    case 'daisies': {
      // Daisies look outwards more than up, so their faces show from across the room.
      const turn = rad(s.spinDeg);
      const f = bloomFrame(s, facing.multiplyScalar(0.55).add(new Vector3(Math.cos(turn) * 0.35, 0, Math.abs(Math.sin(turn)) * 0.5)).normalize());
      ring(b, f, 11, 0, d * 0.31, 0, -8, [d * 0.19, d * 0.06, d * 0.42], new Color(hex));
      b.add(ball, f.clone().multiply(step([0, d * 0.03, 0], [0, 0, 0], [d * 0.34, d * 0.2, d * 0.34])), new Color(DAISY_MIDDLE));
      break;
    }
    default:
  }
}

/** Leaves (or a plume) set along a stem. `t` runs 0 at the vase to 1 at the top. */
function leafAt(b: Bunch, curve: QuadraticBezierCurve3, t: number, aroundDeg: number, length: number, width: number, lift: number, colour: Color) {
  const p = curve.getPoint(t);
  // The leaf lies along its own z, starting at the stem, tipped up by `lift` degrees.
  const m = step([p.x, p.y, p.z], [-lift, aroundDeg, 0]).multiply(step([0, 0, length / 2], [0, 0, 0], [width, Math.max(2, length * 0.09), length]));
  b.add(ball, m, colour);
}

function build(f: Flowers, vaseHeightMm: number, opening: VaseOpening, openTop: boolean) {
  const { stems, bloomMm: d, stemMm } = arrangeFlowers(f, vaseHeightMm, opening);
  const b = new Bunch(Math.min(5, Math.max(1.5, d * (f.kind === 'leafy' ? 0.025 : 0.04))));
  const flower = f.kind !== 'leafy' && f.kind !== 'pampas';
  // Stems start a little way down inside the vase, so none float above a rounded rim.
  const sunk = opening.rimMm * 0.1;
  if (openTop) {
    const r = opening.acrossMm / 2;
    b.add(new CircleGeometry(r, 24), step([opening.xMm, opening.rimMm + 1.5, opening.zMm], [-90, 0, 0]), new Color(MOUTH), false);
  }
  stems.forEach((s, i) => {
    const from = new Vector3(s.from[0], s.from[1] - sunk, s.from[2]), to = new Vector3(...s.to);
    // Up first, then out: the way a stem leans on a rim.
    const bend = new Vector3(from.x + (to.x - from.x) * 0.3, from.y + (to.y - from.y) * 0.62, from.z + (to.z - from.z) * 0.3);
    const curve = new QuadraticBezierCurve3(from, bend, to);
    b.add(new TubeGeometry(curve, 7, stemMm / 2, 5), new Matrix4(), new Color(f.kind === 'pampas' ? STRAW_STEM : f.kind === 'leafy' ? shade(f.hex, -0.35) : STEM));
    if (flower) bloom(b, f.kind, s, d, f.hex);
    if (f.kind === 'roses') for (const [t, side] of [[0.62, 0], [0.76, 1]] as const) leafAt(b, curve, t, s.spinDeg + side * 170, d * 0.62, d * 0.32, 20, shade(LEAF, side ? 0.08 : -0.1));
    if (f.kind === 'tulips' && i % 2 === 0) leafAt(b, curve, 0.22, s.spinDeg, d * 2.1, d * 0.42, 62, shade(LEAF, -0.05));
    if (f.kind === 'leafy') {
      const pairs = 4;
      for (let k = 0; k < pairs; k++) {
        const t = 0.34 + (0.6 * k) / (pairs - 1);
        const size = d * (1.05 - 0.45 * (k / (pairs - 1)));
        for (const side of [0, 180]) leafAt(b, curve, t, s.spinDeg + k * 77 + side, size, size * 0.62, 28, shade(f.hex, (k + i) % 2 ? 0.12 : -0.08));
      }
      leafAt(b, curve, 0.98, s.spinDeg, d * 0.6, d * 0.36, 78, shade(f.hex, 0.12));
    }
    if (f.kind === 'pampas') {
      // One long soft plume over the top of the stem, with paler tufts brushed up its sides.
      const span = curve.getLength() * 0.62;
      const tuft = (t: number, aroundDeg: number, out: number, width: number, length: number, colour: Color) => {
        const q = new Quaternion().setFromUnitVectors(up, curve.getTangent(t));
        const m = new Matrix4().compose(curve.getPoint(t), q, new Vector3(1, 1, 1)).multiply(step([0, 0, 0], [0, aroundDeg, 0])).multiply(step([0, 0, out], [9, 0, 0], [width, length, width]));
        b.add(ball, m, colour);
      };
      tuft(0.68, 0, 0, d, span * 0.92, shade(f.hex, -0.08));
      for (let k = 0; k < 7; k++) tuft(0.5 + k * 0.055, s.spinDeg + k * 137, d * 0.3, d * 0.42, span * 0.36, shade(f.hex, k % 2 ? 0.3 : 0.08));
    }
  });
  return b.done();
}

// Kept per bunch, so dragging a vase doesn't rebuild its flowers. The oldest are freed first.
const KEEP = 40;
const kept = new Map<string, ReturnType<typeof build>>();
function bunchFor(f: Flowers, vaseHeightMm: number, opening: VaseOpening, openTop: boolean) {
  const key = JSON.stringify([f.kind, f.size, f.hex, vaseHeightMm, opening, openTop]);
  const found = kept.get(key);
  if (found) { kept.delete(key); kept.set(key, found); return found; }
  const made = build(f, vaseHeightMm, opening, openTop);
  kept.set(key, made);
  if (kept.size > KEEP) { const [oldest, g] = kept.entries().next().value!; g.body.dispose(); g.hull.dispose(); kept.delete(oldest); }
  return made;
}

/** The bunch standing in its vase. `openTop` draws the dark opening on a plain flat-topped shape. */
export function buildFlowers(f: Flowers, vaseHeightMm: number, opening: VaseOpening, openTop: boolean, gradient: Texture, outline: string, pick: unknown): Group {
  const { body, hull } = bunchFor(f, vaseHeightMm, opening, openTop);
  const g = new Group();
  // PLACE-11.3b: clicking the flowers picks their vase.
  for (const m of [new Mesh(body, new MeshToonMaterial({ vertexColors: true, gradientMap: gradient })), new Mesh(hull, new MeshBasicMaterial({ color: outline, side: BackSide }))]) {
    m.userData = { pick, flowers: true };
    g.add(m);
  }
  return g;
}
