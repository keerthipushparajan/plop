import { BackSide, Color, Matrix3, Mesh, Quaternion, Vector3, type Group, type MeshPhongMaterial, type Object3D, type PerspectiveCamera, type Texture } from 'three';
import { onWall, walls, type Point, type Wall } from '../../core/room/geometry';
import { FINISH_SHINE, kelvinHex, lampShows, letsDaylightIn, realLights, sunAt, sunThrough, wallBearings } from '../../core/room/light';
import type { ShownProduct } from '../../core/room/products';
import type { PlacedLight } from '../../core/room/schema';
import type { Rgb, RevealLamp, RevealMaterial, RevealScene, RevealTexture, RevealWindow } from '../../core/reveal/scene';
import { fromThree, toThree } from '../adapter';
import { buildRoom, disposeRoom, type FinishImage, type Room3D, type RoomColours } from '../buildRoom';
import { wallFacesCamera } from '../camera';
import type { ProductLook } from '../cartoonProduct';
import { bulbOf } from '../lighting';
import type { RealPhoto } from './realPhoto';

// REND-04: turns the 3D room into the plain numbers the reveal traces. It starts from the very
// same room the 3D view draws (buildRoom), so nothing can be in a different place or size, and
// swaps the cartoon parts for real ones: photos instead of cartoon colours, no ink outlines,
// frames on windows and doors.

/** Light from a white sky through a window is 1; everything else is measured against it. */
const SKY: Rgb = [0.93, 0.98, 1.08];
const NIGHT_SKY: Rgb = [0.0022, 0.003, 0.0055];
const SUN = 2.4;
/** Soft light everywhere, by day and by night, against the sky. */
const FILL_DAY = 0.008, FILL_NIGHT = 0.0012;
/** A lamp's strength per lumen (mm units), somewhat stronger than life so a lit lamp shows by day too. */
const LAMP = 6.5;
const BULB_MM = 55;
/** How brightly a lit lamp's own shade glows, against the light it gives. */
const GLOW = 2.2;
/** How far doors, windows and archways sit back into the wall. */
const WALL_MM = 100, GLASS_BACK_MM = 65, DOOR_BACK_MM = 25, BEYOND_MM = 1500;
/** The rest of the home, seen (and lighting the room) through an open side or an archway, against the sky. */
const BEYOND_DAY = 0.1;

const linear = (hex: string): Rgb => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const COAT: Record<string, [coat: number, rough: number]> = { chalk: [0, 1], matte: [0, 1], eggshell: [0.2, 0.5], satin: [0.26, 0.3], gloss: [1, 0.1] };

export interface RevealInput {
  room: Room3D;
  products: readonly ShownProduct[];
  look: (p: ShownProduct) => ProductLook | null;
  /** The product's real photo, when it has one. */
  photo: (p: ShownProduct) => RealPhoto | null;
  image: FinishImage;
  colours: RoomColours;
  camera: PerspectiveCamera;
  showCeiling: boolean;
  hour: number;
  /** REND-03.4: for a room photo, mark what the design doesn't change, so the photo's own shows there. */
  forPhoto?: boolean;
  /** The room as it is without the new things, for the light they take away or add. Lamps still shine. */
  bare?: boolean;
}

export function revealScene(input: RevealInput): RevealScene {
  const { room, products, camera, hour } = input;
  // OPEN-01.3 and FIX-01: real things are painted white where plop. marks them in colour.
  const colours = { ...input.colours, fixed: '#F1EEE8' };
  const group = buildRoom({ ...room, compare: null }, colours, null, { list: products, look: input.look }, input.image);
  group.updateMatrixWorld(true);

  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], material: number[] = [], owner: number[] = [], cutAway: number[] = [];
  const materials: RevealMaterial[] = [], textures: RevealTexture[] = [];
  const textureOf = new Map<unknown, number>();
  const addTexture = (key: unknown, make: () => RevealTexture | null): number => {
    const got = textureOf.get(key);
    if (got !== undefined) return got;
    const t = make();
    const index = t ? textures.push(t) - 1 : -1;
    textureOf.set(key, index);
    return index;
  };
  const addMaterial = (m: Partial<RevealMaterial>) => materials.push({ colour: [0.8, 0.8, 0.8], texture: -1, emit: [0, 0, 0], window: false, coat: 0, rough: 1, mirrorNormal: null, ...m }) - 1;
  const addTriangles = (mesh: Mesh, mat: number, own: number, cut: boolean, tint?: (tri: number) => number) => {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
    const turn = new Matrix3().getNormalMatrix(mesh.matrixWorld), v = new Vector3();
    for (let i = 0; i + 2 < pos.count; i += 3) {
      for (let k = i; k < i + 3; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld); positions.push(v.x, v.y, v.z);
        if (nor) { v.fromBufferAttribute(nor, k).applyMatrix3(turn).normalize(); normals.push(v.x, v.y, v.z); } else normals.push(0, 0, 0);
        uvs.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
      }
      material.push(tint ? tint(i) : mat); owner.push(own); cutAway.push(cut ? 1 : 0);
    }
    if (g !== mesh.geometry) g.dispose();
  };
  const box = (centre: Vector3, along: Vector3, size: [number, number, number], mat: number, cut: boolean) => {
    // A plain box standing on a wall: `along` the wall, up, and out into the room.
    const up = new Vector3(0, 1, 0), out = new Vector3().crossVectors(along, up);
    const c = (a: number, b: number, d: number) => centre.clone().addScaledVector(along, (a * size[0]) / 2).addScaledVector(up, (b * size[1]) / 2).addScaledVector(out, (d * size[2]) / 2);
    const faces: [number, number, number][][] = [
      [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]],
      [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]],
      [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    ];
    for (const f of faces) for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      for (const k of tri) { const p = c(...f[k]!); positions.push(p.x, p.y, p.z); normals.push(0, 0, 0); uvs.push(0, 0); }
      material.push(mat); owner.push(-1); cutAway.push(cut ? 1 : 0);
    }
  };

  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, mat: number, cut: boolean, uv: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    const p = [a, b, c, d];
    for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      for (const k of tri) { positions.push(p[k]!.x, p[k]!.y, p[k]!.z); normals.push(0, 0, 0); uvs.push(...uv[k]!); }
      material.push(mat); owner.push(-1); cutAway.push(cut ? 1 : 0);
    }
  };
  /** A wall (or a tiled part of one) with real holes where its doors, windows and archways are. */
  const cutWall = (w: Wall, mesh: Mesh, mat: number, cut: boolean) => {
    const pos = mesh.geometry.getAttribute('position'), uv = mesh.geometry.getAttribute('uv');
    // buildRoom's quad: points 0, 1, 2 and 5 are its corners, starting at the lower left.
    const spot = (i: number) => { const [x, y, z] = fromThree({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) }); return { t: (x - w.start[0]) * w.along[0] + (y - w.start[1]) * w.along[1], into: (x - w.start[0]) * w.inward[0] + (y - w.start[1]) * w.inward[1], z }; };
    const a = spot(0), c = spot(2), holes = room.openings.filter((o) => o.wall === w.index && !o.hidden).map((o) => { const z0 = o.kind === 'window' ? o.sillMm : 0; return [o.fromCornerMm, o.fromCornerMm + o.widthMm, z0, z0 + o.heightMm] as const; });
    const lines = (from: number, to: number, cuts: number[]) => [from, ...[...new Set(cuts)].filter((v) => v > from && v < to).sort((x, y) => x - y), to];
    const ts = lines(a.t, c.t, holes.flatMap((h) => [h[0], h[1]])), zs = lines(a.z, c.z, holes.flatMap((h) => [h[2], h[3]]));
    const U = (t: number) => uv.getX(0) + ((uv.getX(2) - uv.getX(0)) * (t - a.t)) / (c.t - a.t), V = (z: number) => uv.getY(0) + ((uv.getY(2) - uv.getY(0)) * (z - a.z)) / (c.z - a.z);
    for (let i = 0; i + 1 < ts.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const t0 = ts[i]!, t1 = ts[i + 1]!, z0 = zs[j]!, z1 = zs[j + 1]!, t = (t0 + t1) / 2, z = (z0 + z1) / 2;
      if (holes.some((h) => t > h[0] && t < h[1] && z > h[2] && z < h[3])) continue;
      const at3 = (tt: number, zz: number) => toThree(onWall(w, tt, a.into), zz);
      quad(at3(t0, z0), at3(t1, z0), at3(t1, z1), at3(t0, z1), mat, cut, [[U(t0), V(z0)], [U(t1), V(z0)], [U(t1), V(z1)], [U(t0), V(z1)]]);
    }
  };

  // Everything built in is already in the photo; walls, floor and ceiling only until they get something new.
  const keep = !!input.forPhoto;
  const eye = fromThree(camera.position), at: Point = [eye[0], eye[1]];
  const ws = walls(room.shape);
  const seen = ws.map((w) => wallFacesCamera(w, at));
  const sun = sunAt(hour), day = sun.daylight;
  const sky = SKY.map((s, k) => NIGHT_SKY[k]! + (s * (1 - sun.warmth * [0, 0.18, 0.42][k]!) - NIGHT_SKY[k]!) * day) as Rgb;
  const shows = lampShows(day);
  const strength = (lumens: number) => lumens * LAMP * (0.35 + 0.65 * shows);
  const beyond = sky.map((v, k) => v * BEYOND_DAY * day * [1.04, 1, 0.9][k]! + 0.0004) as Rgb;
  const lights = products.filter((p): p is ShownProduct & { light: PlacedLight } => !!p.light);
  const lit = new Set(lights.filter((l) => l.light.on).map((l) => l.id));

  const productIndex = new Map(products.map((p, i) => [p.id, i]));
  const wallOf = (o: Object3D): number | null => { for (let x: Object3D | null = o; x; x = x.parent) if (typeof x.userData.wall === 'number') return x.userData.wall; return null; };
  const productOf = (o: Object3D): ShownProduct | null => { for (let x: Object3D | null = o; x; x = x.parent) { const i = productIndex.get(x.userData.product as string); if (i !== undefined) return products[i]!; } return null; };

  group.traverse((o) => {
    if (!(o instanceof Mesh) || o.userData.handle || o.userData.glow) return;
    const m = o.material as MeshPhongMaterial;
    // Ink outlines are drawn from the inside; a real picture has none.
    if (m.side === BackSide) return;
    const item = o.userData.item as { kind: string; id: string } | undefined;
    // Light points are marks for the electrician, not things you see.
    if (item?.kind === 'socket' && room.sockets.find((s) => s.id === item.id)?.kind === 'light') return;
    const wall = wallOf(o), product = productOf(o);
    if (input.bare && (product || item?.kind === 'opening')) return;
    const surface = (o.userData.pick as { kind: string } | null | undefined)?.kind;
    const own = product ? productIndex.get(product.id)! : -1;
    let cut = wall !== null && !seen[wall];
    if (o.userData.ceiling) cut = !input.showCeiling || eye[2] >= room.ceilingMm;
    // Doors, windows and archways are made below, set back into the wall.
    if (item?.kind === 'opening' && !(m.vertexColors || o.geometry.getAttribute('position').count > 6)) return;
    const map = m.map as Texture | null;
    // A cartoon shaped from its photo wears the photo itself; anything else already wears real pictures.
    const picture = product && map && map === input.look(product)?.shape?.texture ? input.photo(product) : null;
    const texture = picture ? addTexture(picture, () => picture.texture) : map ? addTexture(map, () => pixelsOf(map)) : -1;
    let colour: Rgb = m.color ? [m.color.r, m.color.g, m.color.b] : [0.8, 0.8, 0.8];
    if (wall !== null && o.userData.wallSurface) colour = o.userData.finished ? [1, 1, 1] : linear(room.paint?.walls[String(wall)]?.hex ?? colours.wall);
    const finish = finishOf(o, room, m);
    const front = new Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new Quaternion()));
    const glow = product && lit.has(product.id) ? (GLOW * strength(product.light!.lumens)) / (Math.max(product.widthMm, product.heightMm) / 2) ** 2 : 0;
    const warm = glow ? linear(kelvinHex(product!.light!.kelvin)) : null;
    const untouched = keep && (o.userData.wallSurface ? !room.paint?.walls[String(wall)] && !o.userData.finished
      : surface === 'floor' || surface === 'ceiling' ? !room.paint?.[surface] && !room.finishLooks?.[surface] : !!item && item.kind !== 'opening');
    const base: Partial<RevealMaterial> = { colour, keep: untouched, texture, coat: finish[0], rough: finish[1], emit: warm ? (warm.map((c) => c * glow) as Rgb) : [0, 0, 0], mirrorNormal: picture?.mirror ? [front.x, front.y, front.z] : null };
    const shades = o.geometry.getAttribute('color');
    // Curtains: their folds are shaded by real light here, so their drawn-in shading is left out.
    if (wall !== null && o.userData.wallSurface) { cutWall(ws[wall]!, o, addMaterial(base), cut); return; }
    if (!product || !shades || !m.vertexColors) { addTriangles(o, addMaterial(base), own, cut); return; }
    // Flowers: every petal and leaf has its own colour.
    const index = o.geometry.index, made = new Map<string, number>();
    addTriangles(o, 0, own, cut, (i) => {
      const v = index ? index.getX(i) : i, c = [shades.getX(v), shades.getY(v), shades.getZ(v)] as Rgb, key = c.map((x) => x.toFixed(2)).join();
      let mat = made.get(key);
      if (mat === undefined) { mat = addMaterial({ ...base, colour: c, emit: [0, 0, 0] }); made.set(key, mat); }
      return mat;
    });
  });

  // Frames, so windows and doors look like the real thing. They sit around (and just inside) the opening's own size.
  const white = addMaterial({ keep, colour: linear('#F4F1EA'), coat: 0.4, rough: 0.4 });
  const windows: RevealWindow[] = [];
  const bearings = wallBearings(room.shape, room.wallAFacesDeg ?? 0);
  let sunny = 0;
  for (const o of room.openings) {
    const w = ws[o.wall];
    if (!w || o.hidden) continue;
    const cut = !seen[o.wall];
    const along = toThree(w.along as Point).normalize();
    const z0 = o.kind === 'window' ? o.sillMm : 0;
    const T = 45, l = o.fromCornerMm, r = l + o.widthMm, top = z0 + o.heightMm, middle = (l + r) / 2, half = (z0 + top) / 2;
    const p3 = (t: number, into: number, z: number) => toThree(onWall(w, t, into), z);
    const bar = (t: number, z: number, wide: number, high: number, deep: number, into: number, mat = white) => box(p3(t, into, z), along, [wide, high, deep], mat, cut);
    const paint = room.paint?.walls[String(o.wall)]?.hex ?? colours.wall;
    const lining = addMaterial({ keep, colour: linear(paint) });
    const back = o.kind === 'archway' ? BEYOND_MM : letsDaylightIn(o) ? GLASS_BACK_MM : DOOR_BACK_MM;
    // The sides, top and sill of the hole in the wall.
    const thick = -Math.min(back, WALL_MM);
    quad(p3(l, 0, z0), p3(l, thick, z0), p3(l, thick, top), p3(l, 0, top), lining, cut);
    quad(p3(r, 0, z0), p3(r, thick, z0), p3(r, thick, top), p3(r, 0, top), lining, cut);
    quad(p3(l, 0, top), p3(l, thick, top), p3(r, thick, top), p3(r, 0, top), lining, cut);
    quad(p3(l, 0, z0), p3(l, thick, z0), p3(r, thick, z0), p3(r, 0, z0), o.kind === 'window' ? white : lining, cut);
    if (o.kind === 'archway') {
      // A plain glimpse of the next room: its floor, and a wall some way behind.
      const next = addMaterial({ keep, colour: linear('#E9E1D3'), emit: beyond.map((v) => v * 1.2) as Rgb }), ground = addMaterial({ keep, colour: linear(room.paint?.floor?.hex ?? colours.floor) });
      const far = -BEYOND_MM, wide = 900;
      quad(p3(l - wide, far, 0), p3(r + wide, far, 0), p3(r + wide, far, top + 600), p3(l - wide, far, top + 600), next, cut);
      quad(p3(l - wide, thick, 0), p3(r + wide, thick, 0), p3(r + wide, far, 0), p3(l - wide, far, 0), ground, cut);
      quad(p3(l - wide, thick, top + 600), p3(r + wide, thick, top + 600), p3(r + wide, far, top + 600), p3(l - wide, far, top + 600), next, cut);
      quad(p3(l - wide, thick, 0), p3(l - wide, far, 0), p3(l - wide, far, top + 600), p3(l - wide, thick, top + 600), next, cut);
      quad(p3(r + wide, thick, 0), p3(r + wide, far, 0), p3(r + wide, far, top + 600), p3(r + wide, thick, top + 600), next, cut);
      continue;
    }
    // Its frame.
    const into = -back + 20;
    bar(l + T / 2, half, T, o.heightMm, 40, into); bar(r - T / 2, half, T, o.heightMm, 40, into); bar(middle, top - T / 2, o.widthMm, T, 40, into);
    if (!letsDaylightIn(o)) {
      // The door itself, two raised panels and a handle, as on most inside doors.
      const wood = addMaterial({ keep, colour: linear(colours.door), coat: 0.5, rough: 0.4 }), wide = o.widthMm - 2 * T - 220;
      quad(p3(l, -back, z0), p3(r, -back, z0), p3(r, -back, top), p3(l, -back, top), wood, cut);
      if (wide > 100) for (const [a, b] of [[0.09, 0.42], [0.5, 0.92]] as const) bar(middle, z0 + o.heightMm * ((a + b) / 2), wide, o.heightMm * (b - a), 14, -back + 5, wood);
      bar(o.hinge === 'left' ? r - T - 60 : l + T + 60, z0 + 1000, 110, 18, 24, -back + 25, addMaterial({ keep, colour: linear('#B9A67C'), coat: 0.9, rough: 0.25 }));
      continue;
    }
    if (o.kind === 'window') bar(middle, z0 + T / 2, o.widthMm, T, 40, into);
    const parts = Math.max(1, Math.round(o.widthMm / 750));
    for (let i = 1; i < parts; i++) bar(l + (o.widthMm * i) / parts, half, T, o.heightMm, 34, into);
    const corner = p3(l, -back, z0), u = p3(r, -back, z0).sub(corner), n = toThree(w.inward as Point).normalize();
    quad(corner, p3(r, -back, z0), p3(r, -back, top), p3(l, -back, top), addMaterial({ keep, window: true, emit: sky, colour: [0, 0, 0] }), cut);
    windows.push({ corner: xyz(corner), u: xyz(u), v: [0, o.heightMm, 0], area: o.widthMm * o.heightMm, normal: xyz(n), emit: sky });
    sunny = Math.max(sunny, sunThrough(bearings[o.wall] ?? 0, sun));
  }

  // A built-in cupboard gets doors with a gap between them and small handles.
  const gap = addMaterial({ keep, colour: [0.03, 0.03, 0.03] }), metal = addMaterial({ keep, colour: linear('#8C7A5C'), coat: 0.8, rough: 0.3 });
  for (const f of room.fixed) {
    const w = ws[f.wall];
    if (f.kind !== 'cupboard' || f.hidden || !w) continue;
    const along = toThree(w.along as Point).normalize(), doors = Math.max(1, Math.round(f.widthMm / 600)), out = f.outMm + f.depthMm, z = f.fromFloorMm + f.heightMm / 2;
    for (let i = 0; i < doors; i++) {
      const t = f.fromCornerMm + (f.widthMm * i) / doors;
      if (i) box(toThree(onWall(w, t, out + 1), z), along, [4, f.heightMm - 20, 3], gap, false);
      box(toThree(onWall(w, t + (i % 2 ? 55 : f.widthMm / doors - 55), out + 14), f.fromFloorMm + Math.min(1050, f.heightMm / 2)), along, [12, 180, 22], metal, false);
    }
  }

  let toSun: RevealScene['sun'] = null;
  if (sunny > 0 && ws[0]) {
    const a = ws[0], angle = Math.atan2(-a.inward[1], -a.inward[0]) - ((sun.bearingDeg - (room.wallAFacesDeg ?? 0)) * Math.PI) / 180;
    const up = (sun.elevationDeg * Math.PI) / 180;
    const dir = toThree([Math.cos(angle) * Math.cos(up), Math.sin(angle) * Math.cos(up)], Math.sin(up)).normalize();
    const c = linear('#FFF4E0').map((v, k) => v + (linear('#FFAD5C')[k]! - v) * sun.warmth);
    toSun = { to: xyz(dir), light: c.map((v) => v * SUN * Math.min(1, 0.4 + sunny)) as Rgb };
  }
  const lamps: RevealLamp[] = realLights(lights).map((p) => {
    const c = linear(kelvinHex(p.light.kelvin)), k = strength(p.light.lumens);
    return { at: xyz(bulbOf(p)), radius: BULB_MM, power: c.map((v) => v * k) as Rgb, owner: productIndex.get(p.id)! };
  });

  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements, tanY = Math.tan((camera.fov * Math.PI) / 360);
  const paper = new Color(colours.paper).convertLinearToSRGB();
  const scene: RevealScene = {
    positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs),
    material: Uint16Array.from(material), owner: Int16Array.from(owner), cutAway: Uint8Array.from(cutAway),
    materials, textures, windows, lamps, sun: toSun,
    fill: sky.map((s, k) => (day > 0 ? s * FILL_DAY * day : 0) + [0.8, 0.9, 1.2][k]! * FILL_NIGHT) as Rgb,
    beyond,
    camera: { at: xyz(camera.position), right: [e[0]!, e[1]!, e[2]!], up: [e[4]!, e[5]!, e[6]!], forward: [-e[8]!, -e[9]!, -e[10]!], tanX: tanY * camera.aspect, tanY },
    outside: outside(day, sun.warmth),
    background: [paper.r * 255, paper.g * 255, paper.b * 255],
  };
  disposeRoom(group as Group);
  return scene;
}

const xyz = (v: { x: number; y: number; z: number }): Rgb => [v.x, v.y, v.z];

/** LIGHT-02.4: how shiny a surface is, from the shine the 3D view gives it (its paint finish, or its tile, wood or paper). */
function finishOf(o: Mesh, _room: Room3D, m: MeshPhongMaterial): [number, number] {
  if (m.shininess === undefined) return [0.25, 0.45];
  for (const [name, s] of Object.entries(FINISH_SHINE)) if (s.shininess === m.shininess) return COAT[name]!;
  return [0, 1];
}

/** A finish or product picture's own pixels. */
function pixelsOf(t: Texture): RevealTexture | null {
  const img = t.image as HTMLCanvasElement | HTMLImageElement | undefined;
  if (!img || !img.width) return null;
  let canvas = img as HTMLCanvasElement;
  if (!(img instanceof HTMLCanvasElement)) { canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height; canvas.getContext('2d')!.drawImage(img, 0, 0); }
  const d = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  return { w: d.width, h: d.height, data: d.data, repeat: t.wrapS !== 1001 };
}

/** LIGHT-02.2: windows look bright by day, peach in the evening and deep blue at night. */
function outside(day: number, warmth: number): Rgb {
  const mix = (a: Rgb, b: Rgb, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as Rgb;
  return mix([24, 33, 60], mix([238, 246, 252], [252, 222, 190], warmth), Math.sqrt(day));
}
