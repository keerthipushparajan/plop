import { BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, type Texture, EdgesGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, type Material, type Object3D } from 'three';
import { onWall, outline, walls, type Point, type Wall } from '../core/room/geometry';
import { ceilingPoint, fixedHeights, type ItemRef } from '../core/room/items';
import type { ShownProduct } from '../core/room/products';
import type { RoomFile } from '../core/room/schema';
import { toThree } from './adapter';

// Builds the 3D room from the model (VIEW-01.3): floor, ceiling, walls, and on them the doors,
// windows, fixed features, sockets and lights. A flat, drawn look with ink outlines, like the
// room builder mockup. Every clickable mesh says what it is in userData.pick.

export type Room3D = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'sockets'>;
export type Pick3D = { kind: 'wall'; index: number } | { kind: 'floor' } | { kind: 'ceiling' } | { kind: 'item'; ref: ItemRef } | { kind: 'product'; id: string };

export interface RoomColours {
  ink: string; cobalt: string; tomato: string; butter: string; paper: string;
  floor: string; floorSelected: string; wall: string; wallSide: string; ceiling: string;
  window: string; door: string; archway: string; fixed: string; warning: string;
}

/** Small offsets so things on a wall draw just in front of it, never flickering through it. */
const ON_WALL_MM = 4;
const SOCKET_HALF_MM = 45;

function quad(w: Wall, t0: number, t1: number, z0: number, z1: number, into = 0): BufferGeometry {
  const pts = [onWall(w, t0, into), onWall(w, t1, into)];
  const v = [toThree(pts[0]!, z0), toThree(pts[1]!, z0), toThree(pts[1]!, z1), toThree(pts[0]!, z1)];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([v[0], v[1], v[2], v[0], v[2], v[3]].flatMap((p) => [p!.x, p!.y, p!.z]), 3));
  g.computeVertexNormals();
  return g;
}

function flat(points: Point[], heightMm: number): BufferGeometry {
  const shape = new Shape(points.map((p) => ({ x: p[0], y: p[1] }) as never));
  const g = new ShapeGeometry(shape);
  // ShapeGeometry lies in x/y; stand it on the floor (or ceiling) the adapter's way.
  g.rotateX(-Math.PI / 2);
  g.translate(0, heightMm, 0);
  return g;
}

/** Products and how to get a picture onto them; left out, the room is drawn empty. */
export interface Products3D {
  list: readonly ShownProduct[];
  texture: (url: string) => Texture;
}

export function buildRoom(room: Room3D, colours: RoomColours, selected: Pick3D | null, products?: Products3D): Group {
  const group = new Group();
  const same = (p: Pick3D) => JSON.stringify(p) === JSON.stringify(selected);
  const basic = (colour: string, opacity = 1): Material => new MeshBasicMaterial({ color: colour, side: DoubleSide, transparent: opacity < 1, opacity, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edges = (geometry: BufferGeometry, on: boolean, colour = colours.ink) => new LineSegments(new EdgesGeometry(geometry, 1), new LineBasicMaterial({ color: on ? colours.cobalt : colour, linewidth: 1 }));
  const add = (mesh: Object3D, pick: Pick3D | null, extra: Record<string, unknown> = {}) => { mesh.userData = { pick, ...extra }; group.add(mesh); return mesh; };

  const { corners } = outline(room.shape);
  const floorGeo = flat(corners, 0);
  add(new Mesh(floorGeo, basic(same({ kind: 'floor' }) ? colours.floorSelected : colours.floor)), { kind: 'floor' });
  add(edges(floorGeo, same({ kind: 'floor' })), null);
  const ceilingGeo = flat(corners, room.ceilingMm);
  add(new Mesh(ceilingGeo, basic(colours.ceiling)), { kind: 'ceiling' }, { ceiling: true });

  const ws = walls(room.shape);
  for (const w of ws) {
    const pick: Pick3D = { kind: 'wall', index: w.index };
    const parts = new Group();
    parts.userData = { wall: w.index };
    const geo = quad(w, 0, w.lengthMm, 0, room.ceilingMm);
    const mesh = new Mesh(geo, basic(colours.wall));
    mesh.userData = { pick, wallSurface: true, along: w.along };
    parts.add(mesh);
    const line = edges(geo, same(pick));
    line.userData = { pick: null };
    parts.add(line);

    for (const f of room.fixed) {
      if (f.hidden || f.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'fixed', id: f.id };
      const [z0, z1] = fixedHeights(f, room.ceilingMm);
      const box = new BoxGeometry(f.widthMm, Math.max(10, z1 - z0), f.depthMm);
      // Box centre: halfway along its span, half its depth into the room, halfway up.
      const c = onWall(w, f.fromCornerMm + f.widthMm / 2, f.depthMm / 2);
      box.rotateY(Math.atan2(w.along[1], w.along[0]));
      box.translate(c[0], (z0 + z1) / 2, -c[1]);
      const m = new Mesh(box, basic(colours.fixed, 0.75));
      m.userData = { pick: { kind: 'item', ref }, item: ref };
      parts.add(m);
      const l = edges(box, same({ kind: 'item', ref }), colours.ink);
      l.userData = { pick: null };
      parts.add(l);
    }
    for (const o of room.openings) {
      if (o.hidden || o.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'opening', id: o.id };
      const z0 = o.kind === 'window' ? o.sillMm : 0;
      const g = quad(w, o.fromCornerMm, o.fromCornerMm + o.widthMm, z0, z0 + o.heightMm, ON_WALL_MM);
      const colour = o.kind === 'window' ? colours.window : o.kind === 'door' ? colours.door : colours.archway;
      const m = new Mesh(g, basic(colour));
      m.userData = { pick: { kind: 'item', ref }, item: ref };
      parts.add(m);
      const l = edges(g, same({ kind: 'item', ref }));
      l.userData = { pick: null };
      parts.add(l);
    }
    for (const s of room.sockets) {
      if (s.hidden || s.place.on !== 'wall' || s.place.wall !== w.index) continue;
      const ref: ItemRef = { kind: 'socket', id: s.id };
      const half = SOCKET_HALF_MM * Math.min(s.count, 4);
      const t = s.place.fromCornerMm;
      const h = s.place.fromFloorMm;
      const g = quad(w, t - half, t + half, h - SOCKET_HALF_MM, h + SOCKET_HALF_MM, ON_WALL_MM * 2);
      const m = new Mesh(g, basic(s.kind === 'light' ? colours.butter : colours.paper));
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
    const m = new Mesh(g, basic(s.kind === 'light' ? colours.butter : colours.paper));
    m.userData = { pick: { kind: 'item', ref }, item: ref, ceiling: true };
    group.add(m);
    const l = edges(g, same({ kind: 'item', ref }), colours.tomato);
    l.userData = { pick: null, ceiling: true };
    group.add(l);
  }
  if (products) for (const p of products.list) group.add(buildProduct(p, colours, same({ kind: 'product', id: p.id }), products.texture));
  return group;
}

/**
 * PROD-02.1: a product as a shape of exactly its size, with its photos on it: front photo on
 * the front, side photos on both sides, back on the back, top on top. At turn 0 the front
 * faces down the plan (plan -y), which is three.js +z (see adapter.ts).
 */
function buildProduct(p: ShownProduct, colours: RoomColours, isSelected: boolean, texture: (url: string) => Texture): Group {
  const g = new Group();
  const h = Math.max(5, p.heightMm);
  const face = (url: string | undefined) => new MeshBasicMaterial(url ? { map: texture(url), color: '#ffffff' } : { color: colours.paper });
  const pick = { kind: 'product', id: p.id } as const;
  let geometry: BufferGeometry;
  let materials: Material[];
  if (p.round) {
    geometry = new CylinderGeometry(0.5, 0.5, 1, 40);
    geometry.scale(p.widthMm, h, p.depthMm);
    // Cylinder groups: side, top, bottom.
    materials = [face(p.pictures.front), face(p.pictures.top), face(undefined)];
  } else {
    geometry = new BoxGeometry(p.widthMm, h, p.depthMm);
    // Box faces: +x (its left side seen from the front is -x), -x, +y top, -y bottom, +z front, -z back.
    materials = [face(p.pictures.side), face(p.pictures.side), face(p.pictures.top), face(undefined), face(p.pictures.front), face(p.pictures.back ?? p.pictures.front)];
  }
  const mesh = new Mesh(geometry, materials);
  mesh.userData = { pick };
  g.add(mesh);
  const line = new LineSegments(new EdgesGeometry(geometry, 30), new LineBasicMaterial({ color: isSelected ? colours.cobalt : p.warned ? colours.warning : colours.ink }));
  line.userData = { pick: null };
  g.add(line);
  const at = toThree([p.xMm, p.yMm], p.fromFloorMm + h / 2);
  g.position.set(at.x, at.y, at.z);
  g.rotation.y = (p.turnDeg * Math.PI) / 180;
  g.userData = { product: p.id };
  return g;
}

/** Frees the GPU memory of a built room before it is replaced. */
export function disposeRoom(group: Group) {
  group.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mat = m.material as Material | Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}
