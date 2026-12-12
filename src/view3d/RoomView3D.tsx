import { useEffect, useRef, useState } from 'react';
import { PerspectiveCamera, Raycaster, Scene, Vector2, WebGLRenderer, type Group, type Mesh } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { walls, wallLetter, type Point } from '../core/room/geometry';
import { itemWall, type ItemRef } from '../core/room/items';
import { fromThree, toThree } from './adapter';
import { buildRoom, disposeRoom, type Pick3D, type Room3D, type RoomColours } from './buildRoom';
import { EYE_MM, facingEye, nearestFacedWall, rayOnCeiling, rayOnWall, wallFacesCamera } from './camera';
import { view3dStrings as t } from './strings';
import './view3d.css';

export type Drag3DTarget = { on: 'wall'; alongMm: number; heightMm: number } | { on: 'ceiling'; point: Point };
export type DragPhase = 'start' | 'move' | 'end';

interface RoomView3DProps {
  room: Room3D;
  selection: Pick3D | null;
  /** VIEW-02: which wall to face. `seq` changes on every request, so asking again turns back to it. */
  face: { index: number; seq: number };
  onFace: (index: number) => void;
  onSelect?: (pick: Pick3D | null) => void;
  /** ROOM-08.2 / 08.3: an item dragged on its wall or on the ceiling. */
  onDragItem?: (ref: ItemRef, target: Drag3DTarget, phase: DragPhase) => void;
  /** Shown beside the view while dragging (ROOM-08.2). */
  readout?: string | null;
  label: string;
  /** VIEW-01.9: the Show ceiling switch. Left out, the ceiling always shows and there is no switch. */
  ceiling?: { shown: boolean; onToggle: () => void };
}

/** VIEW-02.3: turning to a wall is a short smooth animation. */
const TURN_MS = 450;
const DRAG_START_PX = 4;

function readColours(): RoomColours {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim() || '#999999';
  return {
    ink: v('--ink'), cobalt: v('--cobalt'), tomato: v('--tomato'), butter: v('--butter'), paper: v('--paper'),
    floor: v('--room-floor'), floorSelected: v('--room-floor-selected'), wall: v('--room-wall'), wallSide: v('--room-wall-side'),
    ceiling: v('--room-ceiling'), window: v('--room-window'), door: v('--room-door'), archway: v('--room-archway'), fixed: v('--room-fixed'),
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
}

// The 3D room (VIEW-01.3). It reads the model and reports clicks and drags; it never changes
// the model itself (CLAUDE.md 5). Opens at eye height facing a wall, with the walls between
// you and the room cut away (VIEW-01.4). Zoom, pan and turn freely; the room stays upright.
const FOV = 50;
const WIDE_ASPECT = 1.4;
/** A narrow pane (side by side) keeps the same sideways view by opening the lens up, so the whole room still fits. */
function fovFor(aspect: number): number {
  if (aspect >= WIDE_ASPECT) return FOV;
  const halfWide = Math.atan(Math.tan((FOV * Math.PI) / 360) * WIDE_ASPECT);
  return Math.min(80, (Math.atan(Math.tan(halfWide) / aspect) * 360) / Math.PI);
}

export function RoomView3D({ room, selection, face, onFace, onSelect, onDragItem, readout, label, ceiling }: RoomView3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  const [facing, setFacing] = useState(face.index);
  const showCeiling = ceiling?.shown ?? true;
  const latest = useRef({ room, onSelect, onDragItem, showCeiling });
  latest.current = { room, onSelect, onDragItem, showCeiling };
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
          const surface = child.children.find((c) => c.userData.wallSurface) as Mesh | undefined;
          if (surface) {
            const lit = Math.abs(ws[index]!.along[0] * right[0] + ws[index]!.along[1] * right[1]);
            (surface.material as unknown as { color: { set: (c: string) => void } }).color.set(lit > 0.9 ? s.colours.wall : s.colours.wallSide);
          }
        }
        // From above the ceiling you look down into the room, so the ceiling steps aside.
        // VIEW-01.9: the Show ceiling switch can hide it too.
        if (child.userData.ceiling) child.visible = latest.current.showCeiling && camPlan[2] < latest.current.room.ceilingMm;
      });
      renderer.render(scene, camera);
      const faced = nearestFacedWall(latest.current.room.shape, cam, [fromThree(controls.target)[0], fromThree(controls.target)[1]]);
      setFacing((cur) => (cur === faced ? cur : faced));
    };
    stage.current = { renderer, scene, camera, controls, group: null, colours: readColours(), render };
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
    const pointerRay = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return ray;
    };
    const pickAt = (e: PointerEvent): Pick3D | null => {
      const group = stage.current?.group;
      if (!group) return null;
      const hits = pointerRay(e).intersectObjects(group.children, true).filter((h) => {
        let o: typeof h.object | null = h.object;
        while (o) { if (!o.visible) return false; o = o.parent; }
        return h.object.userData.pick;
      });
      return (hits[0]?.object.userData.pick as Pick3D | undefined) ?? null;
    };
    let press: { x: number; y: number; pick: Pick3D | null; dragging: boolean; started: boolean; id: number } | null = null;
    const target = (e: PointerEvent, ref: ItemRef): Drag3DTarget | null => {
      const r = pointerRay(e).ray;
      const origin = fromThree(r.origin);
      const dir = fromThree(r.direction);
      const { room: current } = latest.current;
      const wall = itemWall(current, ref);
      if (wall === null) {
        const p = rayOnCeiling(current.ceilingMm, origin, dir);
        return p ? { on: 'ceiling', point: p } : null;
      }
      const w = walls(current.shape)[wall];
      const hit = w ? rayOnWall(w, origin, dir) : null;
      return hit ? { on: 'wall', ...hit } : null;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || e.target !== renderer.domElement) return;
      const pick = pickAt(e);
      const draggable = pick?.kind === 'item' && !!latest.current.onDragItem;
      press = { x: e.clientX, y: e.clientY, pick, dragging: draggable, started: false, id: e.pointerId };
      if (draggable) {
        e.stopPropagation();
        controls.enabled = false;
        renderer.domElement.setPointerCapture?.(e.pointerId);
        latest.current.onSelect?.(pick);
      }
    };
    const move = (e: PointerEvent) => {
      if (!press?.dragging || press.id !== e.pointerId || press.pick?.kind !== 'item') return;
      if (!press.started && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX) return;
      const goal = target(e, press.pick.ref);
      if (!goal) return;
      latest.current.onDragItem?.(press.pick.ref, goal, press.started ? 'move' : 'start');
      if (!press.started) { press.started = true; latest.current.onDragItem?.(press.pick.ref, goal, 'move'); }
    };
    const up = (e: PointerEvent) => {
      if (!press || press.id !== e.pointerId) return;
      const p = press;
      press = null;
      controls.enabled = true;
      if (p.dragging && p.started && p.pick?.kind === 'item') {
        const goal = target(e, p.pick.ref);
        if (goal) latest.current.onDragItem?.(p.pick.ref, goal, 'end');
        return;
      }
      // A click without moving selects what's under the pointer, or nothing (VIEW-03.1).
      if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_START_PX) latest.current.onSelect?.(p.pick);
    };
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    return () => {
      observer.disconnect();
      el.removeEventListener('pointerdown', down, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      controls.dispose();
      if (stage.current?.group) disposeRoom(stage.current.group);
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
    s.group = buildRoom(room, s.colours, selection);
    s.scene.add(s.group);
    s.render();
  }, [room, selection]);

  useEffect(() => { stage.current?.render(); }, [showCeiling]);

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
      {!failed && ceiling && (
        <button type="button" className="view3d__ceiling" aria-pressed={ceiling.shown} onClick={ceiling.onToggle}>{t.showCeiling}</button>
      )}
      {!failed && (
        <div className="view3d__turn">
          <button type="button" aria-label={t.turnLeft} onClick={() => onFace(((turningTo.current ?? facing) - 1 + n) % n)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <span data-testid="facing">{t.facing(wallLetter(facing))}</span>
          <button type="button" aria-label={t.turnRight} onClick={() => onFace(((turningTo.current ?? facing) + 1) % n)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
