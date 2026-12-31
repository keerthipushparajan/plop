import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer, type Group, type Mesh, type MeshPhongMaterial } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { walls, wallLetter, type Point } from '../core/room/geometry';
import { openingBox } from '../core/room/resizeOpening';
import { edgesAt, type AreaEdges } from '../core/room/finishArea';
import { fixedCentre, itemWall, type ItemRef } from '../core/room/items';
import type { ShownProduct } from '../core/room/products';
import { fromThree, toThree } from './adapter';
import { buildRoom, builtOf, disposeRoom, PRODUCT_LAYER, ROOM_LAYER, type Pick3D, type Room3D, type RoomColours } from './buildRoom';
import { addSceneLights, setTimeOfDay, type SceneLights } from './lighting';
import { OPENING_HOUR } from '../core/room/light';
import { EYE_MM, facingEye, FOV, fovFor, nearestFacedWall, rayOnCeiling, rayOnLevel, rayOnWall, wallFacesCamera } from './camera';
import type { ProductLook } from './cartoonProduct';
import { lookKey, lookOnce } from './productLook';
import { finishImage } from './finishTexture';
import { roomPicture, type TakePicture } from './roomPicture';
import { revealSource, type RevealSource } from './reveal/revealFrom';
import { Icon } from '../ui/components/Icon';
import { view3dStrings as t } from './strings';
import './view3d.css';

export type Drag3DTarget = { on: 'wall'; alongMm: number; heightMm: number } | { on: 'level'; point: Point };
/** How a dragged thing is held: the level it is followed on, and how far on screen its spot there is from the pointer. */
interface Hold { planeMm: number; off: { x: number; y: number } }
export type DragPhase = 'start' | 'move' | 'end';
/** PLACE-01.2: where a dropped product would go on the floor, the ceiling and the nearest wall under the pointer. */
export interface Drop3D { floor: Point | null; ceiling: Point | null; wall: Point | null }

/** How much darker a painted wall looks when seen at an angle (like --room-wall-side against --room-wall). */
const SIDE_SHADE = 0.94;


interface RoomView3DProps {
  room: Room3D;
  selection: Pick3D | null;
  /** VIEW-02: which wall to face. `seq` changes on every request, so asking again turns back to it. */
  face: { index: number; seq: number };
  onFace: (index: number) => void;
  onSelect?: (pick: Pick3D | null) => void;
  /** ROOM-08.2 / 08.3: an item dragged on its wall or on the ceiling. */
  onDragItem?: (ref: ItemRef, target: Drag3DTarget, phase: DragPhase) => void;
  /** FIN-05.7: an edge (or corner) of the selected wall's area dragged to a point on that wall. */
  onDragArea?: (wall: number, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => void;
  /** OPEN-06: a side (or corner) of the selected door, window or archway dragged to a point on its wall. */
  onResizeOpening?: (id: string, edges: AreaEdges, alongMm: number, heightMm: number, phase: DragPhase) => void;
  /** Shown beside the view while dragging (ROOM-08.2). */
  readout?: string | null;
  label: string;
  /** VIEW-01.9: the Show ceiling switch. Left out, the ceiling always shows and there is no switch. */
  ceiling?: { shown: boolean; onToggle: () => void };
  /** PLACE-01: products placed in the room. */
  products?: readonly ShownProduct[];
  /** PLACE-02: a product dragged across the floor; `point` is where the pointer meets the floor. */
  /** PLACE-05.6: for a wall thing, `heightMm` is where the pointer meets the wall (up from the floor). */
  onDragProduct?: (id: string, point: Point, phase: DragPhase, alt: boolean, heightMm?: number) => void;
  /** PROD-04.1: a product from the find box dropped into the room. */
  onDropProduct?: (productId: string, at: Drop3D) => void;
  /** LIGHT-02.1: the time of day, in hours (13.5 is 1:30 pm); left out, Midday. */
  hour?: number;
  /** LIGHT-02.1: shown in the bottom left corner (the Time of day box). */
  corner?: ReactNode;
  /** COST-04.3: filled with a way to take a picture of another design from this view, while it shows. */
  takePicture?: MutableRefObject<TakePicture | null>;
  /** REND-04: filled with what the reveal! button needs, while this view shows. */
  reveal?: MutableRefObject<RevealSource | null>;
}

/** PROD-04.1: same as the plan's PRODUCT_DRAG_TYPE (kept here so the 3D view needs nothing from the plan). */
const PRODUCT_DRAG_TYPE = 'application/x-plop-product';

/** VIEW-02.3: turning to a wall is a short smooth animation. */
const TURN_MS = 450;
const DRAG_START_PX = 4;
/** PLACE-05.7: closer to eye level than this, a level plane is seen edge-on and is no use for dragging. */
const EDGE_ON_MM = 400;
/** FIN-05.7: how near an area's edge the pointer grabs it; fingers and pens get more room. */
const EDGE_REACH_PX = 9;
const EDGE_REACH_TOUCH_PX = 20;
/** The resize arrow for each edge and corner, as in any picture editor. */
const edgeCursor = ({ across, up }: AreaEdges) => (!up ? 'ew-resize' : !across ? 'ns-resize' : (across === 'left') === (up === 'top') ? 'nwse-resize' : 'nesw-resize');

function readColours(): RoomColours {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim() || '#999999';
  return {
    ink: v('--ink'), cobalt: v('--cobalt'), tomato: v('--tomato'), butter: v('--butter'), paper: v('--paper'),
    floor: v('--room-floor'), floorSelected: v('--room-floor-selected'), wall: v('--room-wall'), wallSide: v('--room-wall-side'),
    ceiling: v('--room-ceiling'), window: v('--room-window'), door: v('--room-door'), archway: v('--room-archway'), fixed: v('--room-fixed'), warning: v('--warning'),
  };
}

interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  group: Group | null;
  colours: RoomColours;
  render: () => void;
  lights: SceneLights;
}

// The 3D room (VIEW-01.3). It reads the model and reports clicks and drags; it never changes
// the model itself (CLAUDE.md 5). Opens at eye height facing a wall, with the walls between
// you and the room cut away (VIEW-01.4). Zoom, pan and turn freely; the room stays upright.
export function RoomView3D({ room, selection, face, onFace, onSelect, onDragItem, onDragArea, onResizeOpening, readout, label, ceiling, products, onDragProduct, onDropProduct, hour = OPENING_HOUR, corner, takePicture, reveal }: RoomView3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  const [facing, setFacing] = useState(face.index);
  const showCeiling = ceiling?.shown ?? true;
  const latest = useRef({ room, selection, onSelect, onDragItem, onDragArea, onResizeOpening, showCeiling, onDragProduct, onDropProduct, products, hour });
  latest.current = { room, selection, onSelect, onDragItem, onDragArea, onResizeOpening, showCeiling, onDragProduct, onDropProduct, products, hour };
  // VIEW-05.5: what each product's photo says about its colours, worked out once per photo and
  // kept while the view is open. 'reading' while the photo is still being read.
  const looks = useRef(new Map<string, ProductLook | null | 'reading'>());
  const [lookVersion, setLookVersion] = useState(0);
  const shapeKey = JSON.stringify([room.shape, room.ceilingMm]);

  // Set up once: renderer, camera, controls, resizing and pointer handling.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className = 'view3d__canvas';
    renderer.domElement.setAttribute('data-testid', 'view3d-canvas');
    el.prepend(renderer.domElement);
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 50, 400_000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    // The room always stays upright (VIEW-01.3): no looking from below the floor.
    controls.maxPolarAngle = Math.PI * 0.62;

    const render = () => {
      const s = stage.current;
      if (!s?.group) { renderer.render(scene, camera); return; }
      const camPlan = fromThree(camera.position);
      const cam: Point = [camPlan[0], camPlan[1]];
      const ws = walls(latest.current.room.shape);
      const right = fromThree({ x: camera.matrixWorld.elements[0]!, y: camera.matrixWorld.elements[1]!, z: camera.matrixWorld.elements[2]! });
      s.group.children.forEach((child) => {
        const index = child.userData.wall as number | undefined;
        if (index !== undefined && ws[index]) {
          child.visible = wallFacesCamera(ws[index]!, cam);
          // Walls you look at straight on are paper; walls seen at an angle a touch darker.
          // FIN-01.5: a painted wall keeps its paint, a touch darker at an angle in the same way.
          const lit = Math.abs(ws[index]!.along[0] * right[0] + ws[index]!.along[1] * right[1]) > 0.9;
          const paintHex = latest.current.room.paint?.walls[String(index)]?.hex;
          for (const c of child.children) {
            if (!c.userData.wallSurface && !c.userData.compare) continue;
            const own = c.userData.wallSurface ? (c.userData.finished ? '#FFFFFF' : paintHex) : latest.current.room.compare?.hex;
            const colour = ((c as Mesh).material as MeshPhongMaterial).color;
            if (own) colour.set(own).multiplyScalar(lit ? 1 : SIDE_SHADE); else colour.set(lit ? s.colours.wall : s.colours.wallSide);
          }
        }
        // From above the ceiling you look down into the room, so the ceiling steps aside.
        // VIEW-01.9: the Show ceiling switch can hide it too.
        if (child.userData.ceiling) child.visible = latest.current.showCeiling && camPlan[2] < latest.current.room.ceilingMm;
      });
      // LIGHT-02: every light set for the time of day; walls seen at an angle come out a touch
      // darker by themselves, from the light where you stand.
      const built = builtOf(s.group);
      const a = ws[0];
      setTimeOfDay(s.lights, built.lighting, latest.current.hour, camera, controls.target, a ? [-a.inward[0], -a.inward[1]] : [0, -1], latest.current.room.wallAFacesDeg ?? 0, built.glass, s.colours.window);
      // The room first, then the products over it with their own light (buildRoom, layers).
      renderer.clear();
      camera.layers.set(ROOM_LAYER);
      renderer.render(scene, camera);
      camera.layers.set(PRODUCT_LAYER);
      renderer.render(scene, camera);
      camera.layers.set(ROOM_LAYER);
      const faced = nearestFacedWall(latest.current.room.shape, cam, [fromThree(controls.target)[0], fromThree(controls.target)[1]]);
      setFacing((cur) => (cur === faced ? cur : faced));
    };
    renderer.autoClear = false;
    const lights = addSceneLights(scene);
    // The sky and the light from where you stand light the room; the cartoons keep their own.
    lights.sky.layers.set(ROOM_LAYER);
    lights.eye.layers.set(ROOM_LAYER);
    lights.productSky.layers.set(PRODUCT_LAYER);
    lights.productSun.layers.set(PRODUCT_LAYER);
    stage.current = { renderer, scene, camera, controls, group: null, colours: readColours(), render, lights };
    const made = looks.current;
    controls.addEventListener('change', render);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = fovFor(camera.aspect);
      camera.updateProjectionMatrix();
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    // Pointer handling, in the capture phase so a press on an item never also turns the view.
    const ray = new Raycaster();
    // Products are on their own layer (buildRoom); clicks reach every layer.
    ray.layers.enableAll();
    const pointerRay = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return ray;
    };
    /** What's under the pointer, and how high up (mm) the pointer meets it. */
    const hitAt = (e: PointerEvent): { pick: Pick3D; heightMm: number } | null => {
      const group = stage.current?.group;
      if (!group) return null;
      const hits = pointerRay(e).intersectObjects(group.children, true).filter((h) => {
        let o: typeof h.object | null = h.object;
        while (o) { if (!o.visible) return false; o = o.parent; }
        return h.object.userData.pick;
      });
      const hit = hits[0];
      return hit ? { pick: hit.object.userData.pick as Pick3D, heightMm: fromThree(hit.point)[2] } : null;
    };
    const pickAt = (e: PointerEvent): Pick3D | null => hitAt(e)?.pick ?? null;
    // FIN-05.7: where the pointer meets a wall, however far past its ends.
    const pointOnWall = (e: PointerEvent, index: number) => {
      const w = walls(latest.current.room.shape)[index];
      const r = pointerRay(e).ray;
      return w ? rayOnWall(w, fromThree(r.origin), fromThree(r.direction)) : null;
    };
    /** What can be resized: the selected wall's area (FIN-05.7), or the selected door or window (OPEN-06). */
    const resizable = () => {
      const { selection: sel, room: current, onDragArea, onResizeOpening: onOpening } = latest.current;
      if (sel?.kind === 'wall' && onDragArea) {
        const area = current.finishLooks?.areas?.find((a) => a.wall === sel.index);
        return area ? { wall: sel.index, box: area, opening: null } : null;
      }
      if (sel?.kind !== 'item' || sel.ref.kind !== 'opening' || !onOpening) return null;
      const o = current.openings.find((x) => x.id === sel.ref.id);
      return o && !o.locked && !o.hidden ? { wall: o.wall, box: openingBox(o), opening: o } : null;
    };
    /** The edge of it under the pointer, and how far off that edge the pointer is. */
    const edgeAt = (e: PointerEvent): { wall: number; opening: string | null; edges: AreaEdges; dx: number; dz: number } | null => {
      const thing = resizable();
      const w = thing && walls(latest.current.room.shape)[thing.wall];
      const cam = fromThree(camera.position);
      if (!thing || !w || !wallFacesCamera(w, [cam[0], cam[1]])) return null;
      const { box, opening } = thing;
      const hit = pointOnWall(e, thing.wall);
      if (!hit) return null;
      const spot: Point = [w.start[0] + w.along[0] * hit.alongMm, w.start[1] + w.along[1] * hit.alongMm];
      const far = Math.hypot(spot[0] - cam[0], spot[1] - cam[1], hit.heightMm - cam[2]);
      const mmPerPx = (2 * far * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, renderer.domElement.clientHeight);
      const reach = mmPerPx * (e.pointerType === 'mouse' ? EDGE_REACH_PX : EDGE_REACH_TOUCH_PX);
      // OPEN-06.3: the middle of a slim door or window always stays free to move it by.
      const edges = edgesAt(box, hit.alongMm, hit.heightMm, opening ? Math.min(reach, box.widthMm / 4, box.heightMm / 4) : reach);
      if (!edges) return null;
      // A door or archway stands on the floor: it has no bottom edge to drag.
      if (opening && opening.kind !== 'window' && edges.up === 'bottom') edges.up = null;
      if (!edges.across && !edges.up) return null;
      // Something standing or hanging in front of the edge is what you're pointing at (its own curtain is not).
      const front = pickAt(e);
      if (front?.kind === 'product' || (front?.kind === 'item' && front.ref.id !== opening?.id)) return null;
      const x = box.fromCornerMm + (edges.across === 'right' ? box.widthMm : 0), z = box.fromFloorMm + (edges.up === 'top' ? box.heightMm : 0);
      return { wall: thing.wall, opening: opening?.id ?? null, edges, dx: edges.across ? x - hit.alongMm : 0, dz: edges.up ? z - hit.heightMm : 0 };
    };
    let pulling: (NonNullable<ReturnType<typeof edgeAt>> & { x: number; y: number; id: number; started: boolean }) | null = null;
    let pullFrame = 0;
    const pull = (e: PointerEvent, phase: DragPhase) => {
      if (!pulling) return;
      const hit = pointOnWall(e, pulling.wall);
      if (!hit) return;
      const at = [pulling.edges, hit.alongMm + pulling.dx, hit.heightMm + pulling.dz, phase] as const;
      if (pulling.opening) latest.current.onResizeOpening?.(pulling.opening, ...at); else latest.current.onDragArea?.(pulling.wall, ...at);
    };
    let press: { x: number; y: number; pick: Pick3D | null; dragging: boolean; started: boolean; id: number; beam: { planeMm: number; grip: Point } | null; goal: Drag3DTarget | null; hold: Hold | null; last: { point: Point; heightMm?: number } | null } | null = null;
    /** Where the pointer (moved by `off` pixels) meets a level plane, never deeper than the room. */
    const onLevel = (e: { clientX: number; clientY: number }, planeMm: number, off = { x: 0, y: 0 }): Point | null => {
      const r = pointerRay({ clientX: e.clientX + off.x, clientY: e.clientY + off.y } as PointerEvent).ray;
      const look = fromThree(camera.getWorldDirection(new Vector3()));
      return rayOnLevel(planeMm, fromThree(r.origin), fromThree(r.direction), [look[0], look[1]], latest.current.room.shape);
    };
    // PLACE-05.6: a wall thing follows the pointer on the nearest wall it points at, up and down too.
    const onAWall = (e: { clientX: number; clientY: number }): { point: Point; heightMm: number } | null => {
      const r = pointerRay(e as PointerEvent).ray;
      const origin = fromThree(r.origin);
      const dir = fromThree(r.direction);
      let best: { point: Point; heightMm: number; dist: number } | null = null;
      for (const w of walls(latest.current.room.shape)) {
        // Only the walls you can see: the ones cut away in front of you don't catch the pointer.
        if (!wallFacesCamera(w, [origin[0], origin[1]])) continue;
        const hit = rayOnWall(w, origin, dir);
        if (!hit || hit.alongMm < 0 || hit.alongMm > w.lengthMm) continue;
        const point: Point = [w.start[0] + w.along[0] * hit.alongMm, w.start[1] + w.along[1] * hit.alongMm];
        const dist = Math.hypot(point[0] - origin[0], point[1] - origin[1]);
        if (!best || dist < best.dist) best = { point, heightMm: hit.heightMm, dist };
      }
      return best;
    };
    /**
     * PLACE-05.7: how a product on the floor or the ceiling is held while it is dragged. Its foot
     * (or, hanging, the spot it hangs from) keeps its distance on screen from the pointer, and is
     * followed on its own level: the floor or table top it stands on, or the ceiling. Followed on
     * the floor, a pendant could hardly be moved, because pointing up at it never meets the floor.
     */
    const productHold = (e: PointerEvent, id: string): Hold => {
      const { room: current, products: all } = latest.current;
      const p = all?.find((x) => x.id === id);
      const hangs = p?.mount === 'ceiling';
      const eyeMm = fromThree(camera.position)[2];
      const planes = hangs ? [current.ceilingMm, 0] : [p?.fromFloorMm ?? 0, 0, current.ceilingMm];
      const planeMm = planes.find((h) => Math.abs(h - eyeMm) > EDGE_ON_MM) ?? planes[0]!;
      return p ? holdAt(e, [p.xMm, p.yMm], planeMm) : { planeMm, off: { x: 0, y: 0 } };
    };
    /** FIX-01.4: a column is held by its foot, on the floor, like a product. */
    const columnHold = (e: PointerEvent, ref: ItemRef): Hold | null => {
      const { room: current } = latest.current;
      const f = ref.kind === 'fixed' ? current.fixed.find((x) => x.id === ref.id && x.kind === 'column') : undefined;
      const middle = f && fixedCentre(current.shape, f);
      return middle ? holdAt(e, middle, 0) : null;
    };
    const holdAt = (e: PointerEvent, at: Point, planeMm: number): Hold => {
      const spot = toThree([at[0], at[1]], planeMm).project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      // Behind you (zoomed right in), there is no spot on screen to keep a distance from.
      if (!(spot.z > -1 && spot.z < 1)) return { planeMm, off: { x: 0, y: 0 } };
      return { planeMm, off: { x: r.left + ((spot.x + 1) / 2) * r.width - e.clientX, y: r.top + ((1 - spot.y) / 2) * r.height - e.clientY } };
    };
    const productAt = (e: { clientX: number; clientY: number }, id: string): { point: Point; heightMm?: number } | null => {
      const wallThing = latest.current.products?.find((p) => p.id === id)?.mount === 'wall';
      if (wallThing) return onAWall(e);
      const p = onLevel(e, press?.hold?.planeMm ?? 0, press?.hold?.off);
      return p ? { point: p } : null;
    };
    /**
     * FIX-01.3: a beam is long, so it moves by the spot it was picked up at: the pointer is
     * followed on the level plane through that spot, and `grip` is from there to its middle.
     */
    const beamHold = (e: PointerEvent, ref: ItemRef, heightMm: number) => {
      const { room: current } = latest.current;
      const f = ref.kind === 'fixed' ? current.fixed.find((x) => x.id === ref.id && x.kind === 'beam') : undefined;
      const middle = f && fixedCentre(current.shape, f);
      if (!middle) return null;
      const r = pointerRay(e).ray;
      const at = rayOnCeiling(heightMm, fromThree(r.origin), fromThree(r.direction));
      return at ? { planeMm: heightMm, grip: [middle[0] - at[0], middle[1] - at[1]] as Point } : null;
    };
    const target = (e: PointerEvent, ref: ItemRef): Drag3DTarget | null => {
      const r = pointerRay(e).ray;
      const origin = fromThree(r.origin);
      const dir = fromThree(r.direction);
      if (press?.beam) {
        const at = rayOnCeiling(press.beam.planeMm, origin, dir);
        return at ? { on: 'level', point: [at[0] + press.beam.grip[0], at[1] + press.beam.grip[1]] } : null;
      }
      if (press?.hold) {
        const p = onLevel(e, press.hold.planeMm, press.hold.off);
        return p ? { on: 'level', point: p } : null;
      }
      const { room: current } = latest.current;
      const wall = itemWall(current, ref);
      if (wall === null) {
        const p = rayOnCeiling(current.ceilingMm, origin, dir);
        return p ? { on: 'level', point: p } : null;
      }
      const w = walls(current.shape)[wall];
      const hit = w ? rayOnWall(w, origin, dir) : null;
      return hit ? { on: 'wall', ...hit } : null;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || e.target !== renderer.domElement) return;
      const edge = edgeAt(e);
      if (edge) {
        e.stopPropagation();
        controls.enabled = false;
        renderer.domElement.setPointerCapture?.(e.pointerId);
        pulling = { ...edge, x: e.clientX, y: e.clientY, id: e.pointerId, started: false };
        return;
      }
      const hit = hitAt(e);
      const pick = hit?.pick ?? null;
      const draggable = (pick?.kind === 'item' && !!latest.current.onDragItem) || (pick?.kind === 'product' && !!latest.current.onDragProduct);
      press = { x: e.clientX, y: e.clientY, pick, dragging: draggable, started: false, id: e.pointerId, beam: hit && pick?.kind === 'item' ? beamHold(e, pick.ref, hit.heightMm) : null, goal: null, hold: pick?.kind === 'product' ? productHold(e, pick.id) : pick?.kind === 'item' ? columnHold(e, pick.ref) : null, last: null };
      if (draggable) {
        e.stopPropagation();
        controls.enabled = false;
        renderer.domElement.setPointerCapture?.(e.pointerId);
        latest.current.onSelect?.(pick);
      }
    };
    const move = (e: PointerEvent) => {
      if (pulling) {
        if (pulling.id !== e.pointerId) return;
        if (!pulling.started && Math.hypot(e.clientX - pulling.x, e.clientY - pulling.y) < DRAG_START_PX) return;
        pulling.started = true;
        // Laying small tiles again takes a moment, so only the newest position is drawn each frame.
        cancelAnimationFrame(pullFrame);
        pullFrame = requestAnimationFrame(() => pull(e, 'move'));
        return;
      }
      if (!press) { const edge = edgeAt(e); renderer.domElement.style.cursor = edge ? edgeCursor(edge.edges) : ''; }
      if (!press?.dragging || press.id !== e.pointerId) return;
      if (!press.started && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX) return;
      if (press.pick?.kind === 'product') {
        const id = press.pick.id;
        if (!press.started) {
          const p0 = productAt({ clientX: press.x, clientY: press.y }, id);
          if (!p0) return;
          press.started = true;
          latest.current.onDragProduct?.(id, p0.point, 'start', e.altKey, p0.heightMm);
        }
        const p = productAt(e, id);
        if (p) { press.last = p; latest.current.onDragProduct?.(id, p.point, 'move', e.altKey, p.heightMm); }
        return;
      }
      if (press.pick?.kind !== 'item') return;
      const goal = target(e, press.pick.ref);
      if (!goal) return;
      press.goal = goal;
      latest.current.onDragItem?.(press.pick.ref, goal, press.started ? 'move' : 'start');
      if (!press.started) { press.started = true; latest.current.onDragItem?.(press.pick.ref, goal, 'move'); }
    };
    const up = (e: PointerEvent) => {
      if (pulling && pulling.id === e.pointerId) {
        cancelAnimationFrame(pullFrame);
        if (pulling.started) pull(e, 'end');
        pulling = null;
        controls.enabled = true;
        return;
      }
      if (!press || press.id !== e.pointerId) return;
      const p = press;
      // Let go where the pointer no longer meets the ceiling (or wall): it stays where it last was.
      const end = p.dragging && p.started && p.pick?.kind === 'item' ? target(e, p.pick.ref) ?? p.goal : null;
      const endProduct = p.dragging && p.started && p.pick?.kind === 'product' ? productAt(e, p.pick.id) ?? p.last : null;
      press = null;
      controls.enabled = true;
      if (p.dragging && p.started && p.pick?.kind === 'product') {
        if (endProduct) latest.current.onDragProduct?.(p.pick.id, endProduct.point, 'end', e.altKey, endProduct.heightMm);
        return;
      }
      if (p.dragging && p.started && p.pick?.kind === 'item') {
        if (end) latest.current.onDragItem?.(p.pick.ref, end, 'end');
        return;
      }
      // A click without moving selects what's under the pointer, or nothing (VIEW-03.1).
      if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_START_PX) latest.current.onSelect?.(p.pick);
    };
    const dragOver = (e: DragEvent) => {
      if (!latest.current.onDropProduct || !e.dataTransfer?.types.includes(PRODUCT_DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    };
    const drop = (e: DragEvent) => {
      const id = e.dataTransfer?.getData(PRODUCT_DRAG_TYPE);
      if (!id || !latest.current.onDropProduct) return;
      e.preventDefault();
      latest.current.onDropProduct(id, { floor: onLevel(e, 0), ceiling: onLevel(e, latest.current.room.ceilingMm), wall: onAWall(e)?.point ?? null });
    };
    el.addEventListener('dragover', dragOver);
    el.addEventListener('drop', drop);
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(pullFrame);
      el.removeEventListener('dragover', dragOver);
      el.removeEventListener('drop', drop);
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      controls.dispose();
      if (stage.current?.group) disposeRoom(stage.current.group);
      for (const l of made.values()) if (l && l !== 'reading') { l.pattern?.dispose(); l.photo?.dispose(); }
      made.clear();
      renderer.dispose();
      renderer.domElement.remove();
      stage.current = null;
    };
  }, []);

  // Rebuild the room whenever it or the selection changes.
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    if (s.group) { s.scene.remove(s.group); disposeRoom(s.group); }
    const look = (p: ShownProduct) => { const l = looks.current.get(lookKey(p)); return l && l !== 'reading' ? l : null; };
    // FIN-03.1: finish photos are read once; the room is redrawn when one is ready.
    const image = (url: string) => finishImage(url, () => setLookVersion((v) => v + 1));
    s.group = buildRoom(room, s.colours, selection, products ? { list: products, look } : undefined, image);
    s.scene.add(s.group);
    s.render();
  }, [room, selection, products, lookVersion]);

  // VIEW-05.5: read each new product photo once; the room is redrawn when its look is ready.
  useEffect(() => {
    let live = true;
    for (const p of products ?? []) {
      const key = lookKey(p);
      if (looks.current.has(key)) continue;
      looks.current.set(key, 'reading');
      void lookOnce(p).then((l) => { looks.current.set(key, l); if (live) setLookVersion((v) => v + 1); });
    }
    return () => { live = false; };
  }, [products]);

  useEffect(() => { stage.current?.render(); }, [showCeiling, hour]);

  // COST-04.3: a design option is drawn by this same view, so every picture has the same camera and light.
  useEffect(() => {
    if (!takePicture) return;
    takePicture.current = (other, list) => roomPicture(other, list, () => stage.current?.colours ?? null, (group) => {
      const s = stage.current!, own = s.group, now = latest.current;
      if (own) s.scene.remove(own);
      s.group = group;
      s.scene.add(group);
      latest.current = { ...now, room: other };
      try { s.render(); } finally {
        s.scene.remove(group);
        s.group = own;
        if (own) s.scene.add(own);
        latest.current = now;
        // The room itself is back on screen before anything is shown.
        queueMicrotask(() => stage.current?.render());
      }
      return s.renderer.domElement;
    });
    return () => { takePicture.current = null; };
  }, [takePicture]);

  // REND-04: the reveal's "before" is drawn by this same view, so the two always match.
  useEffect(() => {
    if (!reveal || !stage.current) return;
    reveal.current = revealSource(
      () => { const s = stage.current; return s && { renderer: s.renderer, camera: s.camera, target: s.controls.target, colours: s.colours }; },
      () => ({ room: latest.current.room, products: latest.current.products ?? [], showCeiling: latest.current.showCeiling }),
      (group, at, other) => {
        const s = stage.current!, own = s.group, was = latest.current;
        if (own) s.scene.remove(own);
        s.group = group;
        s.scene.add(group);
        latest.current = { ...was, hour: at, room: other };
        try { s.render(); } finally {
          s.scene.remove(group);
          s.group = own;
          if (own) s.scene.add(own);
          latest.current = was;
          // Back to the view on screen once the camera is back in its place.
          queueMicrotask(() => stage.current?.render());
        }
      },
    );
    return () => { reveal.current = null; };
  }, [reveal]);

  // VIEW-02.1 / 02.3: face the asked-for wall, turning smoothly; a new room shape re-aims at once.
  const aimed = useRef<string | null>(null);
  // While a turn is under way, the next arrow press counts on from the wall being turned to.
  const turningTo = useRef<number | null>(null);
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const eye = facingEye(room.shape, face.index);
    const toPos = toThree(eye.position, EYE_MM);
    const toTarget = toThree(eye.target, EYE_MM);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (aimed.current !== shapeKey || reduce) {
      aimed.current = shapeKey;
      s.camera.position.copy(toPos);
      s.controls.target.copy(toTarget);
      s.controls.update();
      s.render();
      return;
    }
    turningTo.current = face.index;
    const fromPos = s.camera.position.clone();
    const fromTarget = s.controls.target.clone();
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / TURN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      // Swing round the room rather than cutting straight through it.
      const mid = fromTarget.clone().lerp(toTarget, e);
      const a = fromPos.clone().sub(fromTarget);
      const b = toPos.clone().sub(toTarget);
      const angA = Math.atan2(a.z, a.x);
      let turn = Math.atan2(b.z, b.x) - angA;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const ang = angA + turn * e;
      const flatLen = Math.hypot(a.x, a.z) * (1 - e) + Math.hypot(b.x, b.z) * e;
      s.camera.position.set(mid.x + Math.cos(ang) * flatLen, a.y * (1 - e) + b.y * e + mid.y, mid.z + Math.sin(ang) * flatLen);
      s.controls.target.copy(mid);
      s.controls.update();
      if (k < 1) frame = requestAnimationFrame(step);
      else turningTo.current = null;
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); turningTo.current = null; };
    // shapeKey covers room.shape; face.seq asks again for the same wall
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face.index, face.seq, shapeKey]);

  const n = walls(room.shape).length;
  return (
    <div className="view3d" ref={host} role="group" aria-label={label} data-testid="view3d" data-facing={wallLetter(facing)}>
      {failed && <p className="view3d__failed">{t.noGraphics}</p>}
      {readout && <div className="view3d__readout" role="status">{readout}</div>}
      {/* LIGHT-02.1: the Time of day box, bottom left; in a narrow view (side by side) it moves to
          the top left so the controls keep their row along the bottom (VIEW-01.10). */}
      {corner && !failed && <div className="view3d__corner">{corner}</div>}
      {/* VIEW-01.10: the named buttons, together in the bottom right corner. */}
      <div className={`view3d__controls${corner && !failed ? ' view3d__controls--beside-corner' : ''}`}>
        {!failed && (<>
          <button type="button" className="view3d__button" onClick={() => onFace(((turningTo.current ?? facing) - 1 + n) % n)}><Icon name="turnLeft" />{t.turnLeft}</button>
          <span className="view3d__facing" data-testid="facing"><span className="visually-hidden">{t.facingPrefix}</span>{t.wall(wallLetter(facing))}</span>
          <button type="button" className="view3d__button" onClick={() => onFace(((turningTo.current ?? facing) + 1) % n)}><Icon name="turnRight" />{t.turnRight}</button>
          {ceiling && <button type="button" className="view3d__button" onClick={ceiling.onToggle}><Icon name="ceiling" />{ceiling.shown ? t.hideCeiling : t.showCeiling}</button>}
        </>)}
      </div>
    </div>
  );
}
