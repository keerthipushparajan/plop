import { BoxGeometry, BufferGeometry, CircleGeometry, Color, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhongMaterial, Shape, ShapeGeometry, type Material, type Object3D } from 'three';
import { floorOutline, onWall, walls, type Point, type Wall } from '../core/room/geometry';
import { ceilingPoint, fixedHeights, type ItemRef } from '../core/room/items';
import type { ShownProduct } from '../core/room/products';
import { FINISH_SHINE } from '../core/room/light';
import type { PaintFinish, RoomFile, RoomPaint } from '../core/room/schema';
import { toThree } from './adapter';
import { cartoonProduct, type ProductLook } from './cartoonProduct';
import { addRoomLights, type RoomLighting } from './lighting';
import { FINISH_LOOK, finishTexture, type Finish3D, type Finishes3D } from './finishTexture';
import { surfaceSize } from '../core/room/finish';
import { buildCurtain, type Curtain3D } from './curtain3D';

// Builds the 3D room from the model (VIEW-01.3): floor, ceiling, walls, and on them the doors,
// windows, fixed features, sockets and lights. A flat, drawn look with ink outlines, like the
// room builder mockup. Every clickable mesh says what it is in userData.pick.

export type Room3D = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'sockets'> & {
  /** FIN-01.5: paint on the walls, floor and ceiling; left out, the room keeps its own colours. */
  paint?: RoomPaint;
  /** FIN-01.3: a second colour on the right half of one wall, to compare. */
  compare?: { wall: number; hex: string } | null;
  /** LIGHT-02.3: compass bearing wall A faces; left out or null, plop. takes north. */
  wallAFacesDeg?: number | null;
  /** FIN-03 / FIN-04: wallpaper, tiles and wood (with their photos), drawn over the paint. */
  finishLooks?: Finishes3D;
  /** FIN-09: curtains (with their photos), by the id of the opening they hang on. */
  curtainLooks?: Record<string, Curtain3D>;
};

/**
 * LIGHT: the room and the products are drawn in two passes with their own lights (layers), so
 * the cartoons keep the soft light they were designed with and the room's surfaces are lit by
 * daylight and lamps. Lamps and sunlight light both.
 */
export const ROOM_LAYER = 0;
export const PRODUCT_LAYER = 1;

/** What the view needs to light a built room: its lights and its window glass. */
export interface BuiltRoom { lighting: RoomLighting | null; glass: Mesh[] }
export const builtOf = (g: Group): BuiltRoom => g.userData.built as BuiltRoom;
/** `walls` is every wall at once (FIN-10.4). */
export type Pick3D = { kind: 'wall'; index: number } | { kind: 'walls' } | { kind: 'floor' } | { kind: 'ceiling' } | { kind: 'item'; ref: ItemRef } | { kind: 'product'; id: string };

export interface RoomColours {
  ink: string; cobalt: string; tomato: string; butter: string; paper: string;
  floor: string; floorSelected: string; wall: string; wallSide: string; ceiling: string;
  window: string; door: string; archway: string; fixed: string; warning: string;
}

/** Small offsets so things on a wall draw just in front of it, never flickering through it. */
const ON_WALL_MM = 4;
/** FIN-05: an area sits between the wall and its doors and windows. */
const AREA_ON_WALL_MM = 2;
const SOCKET_HALF_MM = 45;
/** FIN-05.7 / OPEN-06: the little squares on the edges of a selected wall's area, door or window. */
const HANDLE_HALF_MM = 32;

function quad(w: Wall, t0: number, t1: number, z0: number, z1: number, into = 0, uvHeight?: number): BufferGeometry {
  const pts = [onWall(w, t0, into), onWall(w, t1, into)];
  const v = [toThree(pts[0]!, z0), toThree(pts[1]!, z0), toThree(pts[1]!, z1), toThree(pts[0]!, z1)];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([v[0], v[1], v[2], v[0], v[2], v[3]].flatMap((p) => [p!.x, p!.y, p!.z]), 3));
  // FIN-04: a wall's picture runs along it (u) and up it (v), over its whole length and height.
  const u = (t: number) => t / Math.max(1, w.lengthMm);
  const h = (z: number) => z / Math.max(1, uvHeight ?? z1);
  g.setAttribute('uv', new Float32BufferAttribute([u(t0), h(z0), u(t1), h(z0), u(t1), h(z1), u(t0), h(z0), u(t1), h(z1), u(t0), h(z1)], 2));
  g.computeVertexNormals();
  return g;
}

function flat(points: Point[], heightMm: number, box?: { minX: number; minY: number; widthMm: number; heightMm: number }): BufferGeometry {
  const shape = new Shape(points.map((p) => ({ x: p[0], y: p[1] }) as never));
  const g = new ShapeGeometry(shape);
  if (box) {
    // FIN-04: the floor's (or ceiling's) picture covers the outline's box, in plan x and y.
    const pos = g.getAttribute('position');
    const uv: number[] = [];
    for (let i = 0; i < pos.count; i++) uv.push((pos.getX(i) - box.minX) / Math.max(1, box.widthMm), (pos.getY(i) - box.minY) / Math.max(1, box.heightMm));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  }
  // ShapeGeometry lies in x/y; stand it on the floor (or ceiling) the adapter's way.
  g.rotateX(-Math.PI / 2);
  g.translate(0, heightMm, 0);
  return g;
}

/** Products and what PLOP learned from their photos; left out, the room is drawn empty. */
export interface Products3D {
  list: readonly ShownProduct[];
  look: (p: ShownProduct) => ProductLook | null;
}

/** FIN-04: a finish's photo, when it has been read (the view rebuilds once it has). */
export type FinishImage = (url: string) => HTMLImageElement | null;

export function buildRoom(room: Room3D, colours: RoomColours, selected: Pick3D | null, products?: Products3D, image?: FinishImage): Group {
  const group = new Group();
  const same = (p: Pick3D) => JSON.stringify(p) === JSON.stringify(selected);
  const basic = (colour: string, opacity = 1): Material => new MeshBasicMaterial({ color: colour, side: DoubleSide, transparent: opacity < 1, opacity, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // LIGHT-02.4: surfaces take the light; painted ones shine as much as their finish (unpainted: matte).
  const lit = (colour: string, finish: PaintFinish = 'matte', opacity = 1): Material => {
    const shine = FINISH_SHINE[finish];
    return new MeshPhongMaterial({ color: colour, side: DoubleSide, transparent: opacity < 1, opacity, shininess: shine.shininess, specular: new Color(shine.specular, shine.specular, shine.specular), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  };
  // FIN-03.1: a surface with wallpaper, tiles or wood wears the sample's picture, at true size.
  const dressed = (f: Finish3D | undefined, size: { widthMm: number; heightMm: number }): Material | null => {
    const img = f && image?.(f.picture);
    const map = img && f ? finishTexture(img, f, size.widthMm, size.heightMm, f.second ? image?.(f.second.picture) : null) : null;
    if (!map || !f) return null;
    const m = lit('#FFFFFF', FINISH_LOOK[f.sample.kind === 'wood' || f.sample.kind === 'wallpaper' ? f.sample.kind : 'tile']) as MeshPhongMaterial;
    m.map = map;
    return m;
  };
  const glass: Mesh[] = [];
  const edges = (geometry: BufferGeometry, on: boolean, colour = colours.ink) => new LineSegments(new EdgesGeometry(geometry, 1), new LineBasicMaterial({ color: on ? colours.cobalt : colour, linewidth: 1 }));
  /** FIN-05.7 / OPEN-06: small squares on the edges and corners of something that can be resized; without `bottom`, none along the floor. */
  const addHandles = (parts: Group, w: Wall, { t0, t1, z0, z1 }: { t0: number; t1: number; z0: number; z1: number }, pick: Pick3D, bottom = true) => {
    const h = Math.min(HANDLE_HALF_MM, (t1 - t0) / 6, (z1 - z0) / 6);
    // Kept whole at the ends of the wall, the floor and the ceiling.
    const inside = (v: number, max: number) => Math.min(max - h, Math.max(h, v));
    const middle = { t: (t0 + t1) / 2, z: (z0 + z1) / 2 };
    for (const t of [t0, middle.t, t1]) for (const z of [z0, middle.z, z1]) {
      if ((t === middle.t && z === middle.z) || (!bottom && z === z0)) continue;
      const ct = inside(t, w.lengthMm), cz = inside(z, room.ceilingMm);
      const square = quad(w, ct - h, ct + h, cz - h, cz + h, ON_WALL_MM * 2);
      const dot = new Mesh(square, basic(colours.paper));
      dot.userData = { pick, handle: true };
      parts.add(dot);
      const line = edges(square, true);
      line.userData = { pick: null };
      parts.add(line);
    }
  };
  const add = (mesh: Object3D, pick: Pick3D | null, extra: Record<string, unknown> = {}) => { mesh.userData = { pick, ...extra }; group.add(mesh); return mesh; };

  const corners = floorOutline(room.shape);
  const box = surfaceSize(room, { kind: 'floor' });
  const floorGeo = flat(corners, 0, box);
  // FIN-01.5: painted surfaces show their paint; the rest keep the room's own colours.
  add(new Mesh(floorGeo, dressed(room.finishLooks?.floor, box) ?? lit(room.paint?.floor?.hex ?? (same({ kind: 'floor' }) ? colours.floorSelected : colours.floor), room.paint?.floor?.finish)), { kind: 'floor' });
  add(edges(floorGeo, same({ kind: 'floor' })), null);
  const ceilingGeo = flat(corners, room.ceilingMm, box);
  add(new Mesh(ceilingGeo, dressed(room.finishLooks?.ceiling, box) ?? lit(room.paint?.ceiling?.hex ?? colours.ceiling, room.paint?.ceiling?.finish)), { kind: 'ceiling' }, { ceiling: true });

  const ws = walls(room.shape);
  for (const w of ws) {
    const pick: Pick3D = { kind: 'wall', index: w.index };
    const parts = new Group();
    parts.userData = { wall: w.index };
    const geo = quad(w, 0, w.lengthMm, 0, room.ceilingMm);
    const wallPaint = room.paint?.walls[String(w.index)];
    const wallFinish = dressed(room.finishLooks?.walls[String(w.index)], { widthMm: w.lengthMm, heightMm: room.ceilingMm });
    const mesh = new Mesh(geo, wallFinish ?? lit(wallPaint?.hex ?? colours.wall, wallPaint?.finish));
    // FIN-03: a finished wall is shaded like the rest, but from white, so the picture keeps its colours.
    mesh.userData = { pick, wallSurface: true, along: w.along, finished: !!wallFinish };
    parts.add(mesh);
    if (room.compare?.wall === w.index) {
      // FIN-01.3: the other colour on the wall's right half (as seen from inside), just in front of it.
      const half = new Mesh(quad(w, w.lengthMm / 2, w.lengthMm, 0, room.ceilingMm, 1), lit(room.compare.hex, wallPaint?.finish));
      half.userData = { pick, compare: true };
      parts.add(half);
    }
    const line = edges(geo, same(pick) || selected?.kind === 'walls');
    line.userData = { pick: null };
    parts.add(line);
    // FIN-05.5: part of the wall with its own finish, just in front of the wall (doors and windows draw over it).
    for (const a of room.finishLooks?.areas ?? []) {
      if (a.wall !== w.index) continue;
      const t0 = Math.max(0, a.fromCornerMm), t1 = Math.min(w.lengthMm, a.fromCornerMm + a.widthMm);
      const z0 = Math.max(0, a.fromFloorMm), z1 = Math.min(room.ceilingMm, a.fromFloorMm + a.heightMm);
      const look = dressed(a.look, { widthMm: t1 - t0, heightMm: z1 - z0 });
      if (!look || t1 <= t0 || z1 <= z0) continue;
      const g = quad(w, t0, t1, z0, z1, AREA_ON_WALL_MM);
      // Its picture starts at the area's own lower left corner.
      g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      const m = new Mesh(g, look);
      m.userData = { pick, wallSurface: true, along: w.along, finished: true, area: true };
      parts.add(m);
      if (same(pick)) {
        // FIN-05.7: with its wall selected, the area shows its edges and handles to drag them by.
        const frame = edges(quad(w, t0, t1, z0, z1, ON_WALL_MM), true);
        frame.userData = { pick: null };
        parts.add(frame);
        addHandles(parts, w, { t0, t1, z0, z1 }, pick);
      }
    }

    for (const f of room.fixed) {
      if (f.hidden || f.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'fixed', id: f.id };
      const [z0, z1] = fixedHeights(f, room.ceilingMm);
      const box = new BoxGeometry(f.widthMm, Math.max(10, z1 - z0), f.depthMm);
      // Box centre: halfway along its span, half its depth into the room, halfway up.
      const c = onWall(w, f.fromCornerMm + f.widthMm / 2, f.outMm + f.depthMm / 2);
      // FIX-01.3: a beam belongs to the ceiling, so it stays in view when its wall is cut away.
      // FIX-01.4: so does a column standing out in the room.
      const home = f.kind === 'beam' || f.outMm > 0 ? group : parts;
      box.rotateY(Math.atan2(w.along[1], w.along[0]));
      box.translate(c[0], (z0 + z1) / 2, -c[1]);
      const m = new Mesh(box, lit(colours.fixed, 'matte', 0.75));
      m.userData = { pick: { kind: 'item', ref }, item: ref };
      home.add(m);
      const l = edges(box, same({ kind: 'item', ref }), colours.ink);
      l.userData = { pick: null };
      home.add(l);
    }
    for (const o of room.openings) {
      if (o.hidden || o.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'opening', id: o.id };
      const z0 = o.kind === 'window' ? o.sillMm : 0;
      const g = quad(w, o.fromCornerMm, o.fromCornerMm + o.widthMm, z0, z0 + o.heightMm, ON_WALL_MM);
      // OPEN-01.3: a glass door is drawn and lit like a window.
      const glazed = o.kind === 'window' || (o.kind === 'door' && o.glass);
      const colour = glazed ? colours.window : o.kind === 'door' ? colours.door : colours.archway;
      // LIGHT-02.2: window glass is bright by day and deep blue at night (set by the view).
      const m = new Mesh(g, glazed ? basic(colour) : lit(colour));
      if (glazed) glass.push(m);
      m.userData = { pick: { kind: 'item', ref }, item: ref };
      parts.add(m);
      const l = edges(g, same({ kind: 'item', ref }));
      l.userData = { pick: null };
      parts.add(l);
      // OPEN-06: chosen and not locked, it shows handles to drag its sides by.
      if (same({ kind: 'item', ref }) && !o.locked) addHandles(parts, w, { t0: o.fromCornerMm, t1: o.fromCornerMm + o.widthMm, z0, z1: z0 + o.heightMm }, { kind: 'item', ref }, o.kind === 'window');
      // FIN-09: its curtain, on the same wall (so it hides with the wall); clicking it picks the opening.
      const curtain = room.curtainLooks?.[o.id];
      if (curtain && image) parts.add(buildCurtain(w, o, room.ceilingMm, curtain, image, { kind: 'item', ref }));
    }
    for (const s of room.sockets) {
      if (s.hidden || s.place.on !== 'wall' || s.place.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'socket', id: s.id };
      const half = SOCKET_HALF_MM * Math.min(s.count, 4);
      const t = s.place.fromCornerMm;
      const h = s.place.fromFloorMm;
      const g = quad(w, t - half, t + half, h - SOCKET_HALF_MM, h + SOCKET_HALF_MM, ON_WALL_MM * 2);
      const m = new Mesh(g, lit(s.kind === 'light' ? colours.butter : colours.paper));
      m.userData = { pick: { kind: 'item', ref }, item: ref };
      parts.add(m);
      const l = edges(g, same({ kind: 'item', ref }), colours.tomato);
      l.userData = { pick: null };
      parts.add(l);
    }
    group.add(parts);
  }

  for (const s of room.sockets) {
    if (s.hidden || s.place.on !== 'ceiling') continue;
    const ref: ItemRef = { kind: 'socket', id: s.id };
    const p = ceilingPoint(room.shape, s.place.alongMm, s.place.outMm);
    const g = new CircleGeometry(130, 24);
    g.rotateX(Math.PI / 2);
    g.translate(p[0], room.ceilingMm - ON_WALL_MM, -p[1]);
    const m = new Mesh(g, lit(s.kind === 'light' ? colours.butter : colours.paper));
    m.userData = { pick: { kind: 'item', ref }, item: ref, ceiling: true };
    group.add(m);
    const l = edges(g, same({ kind: 'item', ref }), colours.tomato);
    l.userData = { pick: null, ceiling: true };
    group.add(l);
  }
  const built: BuiltRoom = { lighting: null, glass };
  if (products) {
    for (const p of products.list) {
      const g = buildProduct(p, colours, same({ kind: 'product', id: p.id }), products.look(p));
      g.traverse((o) => o.layers.set(PRODUCT_LAYER));
      group.add(g);
    }
    // LIGHT-01 / LIGHT-02.3: lamps and sunlight light the room and the products (both layers);
    // a lamp's glow is drawn with the products, after the room.
    built.lighting = addRoomLights(group, room, products.list);
    for (const l of [...built.lighting.lamps.map((x) => x.light), ...built.lighting.windows.map((x) => x.light)]) l.layers.enable(PRODUCT_LAYER);
    for (const g of built.lighting.glows) g.sprite.layers.set(PRODUCT_LAYER);
  }
  group.userData.built = built;
  return group;
}

/**
 * PROD-02.1 / VIEW-05: a product as a cartoon of itself, exactly its size, standing at its
 * height off the floor. Its outline is blue when selected and orange when it has something to
 * check. At turn 0 its front faces down the plan (plan -y), which is three.js +z (adapter.ts).
 */
function buildProduct(p: ShownProduct, colours: RoomColours, isSelected: boolean, look: ProductLook | null): Group {
  const outline = isSelected ? colours.cobalt : p.warned ? colours.warning : colours.ink;
  const g = cartoonProduct(p, look, outline, { kind: 'product', id: p.id });
  const at = toThree([p.xMm, p.yMm], p.fromFloorMm);
  g.position.set(at.x, at.y, at.z);
  g.rotation.y = (p.turnDeg * Math.PI) / 180;
  g.userData = { product: p.id };
  return g;
}

/** Frees the GPU memory of a built room before it is replaced. */
export function disposeRoom(group: Group) {
  group.traverse((o) => {
    const m = o as Mesh;
    if (!m.geometry?.userData.kept) m.geometry?.dispose();
    const mat = m.material as Material | Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}
