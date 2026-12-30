import { AdditiveBlending, AmbientLight, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Object3D, PointLight, SpotLight, Sprite, SpriteMaterial, type Mesh, type MeshBasicMaterial, type PerspectiveCamera, type Scene, type Vector3 } from 'three';
import { onWall, walls } from '../core/room/geometry';
import { kelvinHex, lampShows, letsDaylightIn, realLights, sunAt, sunThrough, wallBearings } from '../core/room/light';
import type { ShownProduct } from '../core/room/products';
import type { PlacedLight } from '../core/room/schema';
import { toThree } from './adapter';
import type { Room3D } from './buildRoom';

// LIGHT-01 / LIGHT-02: the lights of the 3D room. One unit is 1 mm (adapter.ts).
//
// The room's lights are built with the room (lamps, their glow, sun through each window) and
// only their strength, colour and the sun's position change with the time of day, so dragging
// the slider never rebuilds the room. The light that is always there (sky, moon, and a soft
// light from where you stand, which makes gloss paint shine) lives in the scene.
//
// LIGHT-02.5: at Midday the room is as bright as before lights came: the sky light plus the
// light from where you stand add up to the surface's own colour on a wall facing you. The light
// from where you stand is faint; it is there for the shine of the finish (LIGHT-02.4), which is
// why the finishes' shine strengths are above 1 (light.ts FINISH_SHINE).

/** Sky light at full day, and the light from where you stand (both in three.js units, see above). */
const SKY = 0.98 * Math.PI;
const FROM_EYE = 0.02 * Math.PI;
/** At night: a faint bluish moonlight so outlines still show (LIGHT-02.2). */
const MOON = 0.1 * Math.PI;
const MOON_COLOUR = new Color('#9DB0E0');
const NIGHT_GLASS = new Color('#1D2747');
const EVENING_SKY = new Color('#FFC890');
/** Cartoon products: the soft light they had before (VIEW-05), dimmed at night. */
const PRODUCT_SKY = 2.0;
const PRODUCT_SUN = 1.3;
/** A lamp's strength per lumen at full show; tuned so an 800 lm pendant lights a 4 m room well at night. */
const LAMP_PER_LUMEN = 22000;
/** Sunlight coming through a window that faces the sun. */
const SUN_STRENGTH = 5;
/** How far outside a window the sun's beam starts. */
const SUN_FROM_MM = 4000;

interface WindowSun { light: SpotLight; target: Object3D; centre: Vector3; planOut: [number, number]; bearingDeg: number; z: number }
interface Lamp { light: PointLight; lumens: number }
interface Glow { sprite: Sprite; lumens: number }

export interface RoomLighting { windows: WindowSun[]; lamps: Lamp[]; glows: Glow[] }

let glowTexture: CanvasTexture | null = null;
/** A soft round glow, made once and shared. */
function glowMap(): CanvasTexture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new CanvasTexture(c);
  glowTexture.userData.kept = true;
  return glowTexture;
}

/** Where a light's bulb is: low in a hanging light, near the top of a lamp. */
export function bulbOf(p: ShownProduct): Vector3 {
  const share = p.mount === 'ceiling' ? 0.2 : p.mount === 'wall' ? 0.6 : 0.85;
  return toThree([p.xMm, p.yMm], p.fromFloorMm + p.heightMm * share);
}

/** LIGHT-01.1 / LIGHT-02.3: the room's lamps, their glow and the sun through each window, added to `group`. */
export function addRoomLights(group: Group, room: Room3D, products: readonly ShownProduct[]): RoomLighting {
  const lighting: RoomLighting = { windows: [], lamps: [], glows: [] };
  const lights = products.filter((p): p is ShownProduct & { light: PlacedLight } => !!p.light);
  for (const p of lights) {
    if (!p.light.on) continue;
    const material = new SpriteMaterial({ map: glowMap(), color: kelvinHex(p.light.kelvin), blending: AdditiveBlending, transparent: true, depthWrite: false });
    const sprite = new Sprite(material);
    const size = 260 + Math.sqrt(p.light.lumens) * 14;
    sprite.scale.set(size, size, 1);
    sprite.position.copy(bulbOf(p));
    sprite.userData = { pick: null, glow: true };
    group.add(sprite);
    lighting.glows.push({ sprite, lumens: p.light.lumens });
  }
  // LIGHT-03.1: only the brightest few really light the room.
  for (const p of realLights(lights)) {
    const light = new PointLight(kelvinHex(p.light.kelvin), 0, 0, 2);
    light.position.copy(bulbOf(p));
    light.userData = { pick: null };
    group.add(light);
    lighting.lamps.push({ light, lumens: p.light.lumens });
  }
  const ws = walls(room.shape);
  const bearings = wallBearings(room.shape, room.wallAFacesDeg ?? 0);
  for (const o of room.openings) {
    if (!letsDaylightIn(o)) continue;
    const w = ws[o.wall];
    if (!w) continue;
    const middle = onWall(w, o.fromCornerMm + o.widthMm / 2);
    const z = (o.kind === 'window' ? o.sillMm : 0) + o.heightMm / 2;
    const light = new SpotLight('#FFFFFF', 0, 0, Math.atan(Math.max(o.widthMm, o.heightMm) / 2 / SUN_FROM_MM) * 1.4, 0.6, 0);
    const target = new Object3D();
    light.target = target;
    light.userData = { pick: null };
    group.add(light, target);
    lighting.windows.push({ light, target, centre: toThree(middle, z), planOut: [-w.inward[0], -w.inward[1]], bearingDeg: bearings[o.wall] ?? 0, z });
  }
  return lighting;
}

/** The light that is always in the scene, made once with the view. */
export interface SceneLights { sky: AmbientLight; eye: DirectionalLight; productSky: HemisphereLight; productSun: DirectionalLight }

export function addSceneLights(scene: Scene): SceneLights {
  const sky = new AmbientLight('#FFFFFF', SKY);
  const eye = new DirectionalLight('#FFFFFF', FROM_EYE);
  // VIEW-05: soft light for the cartoon products.
  const productSky = new HemisphereLight('#fff8ee', '#e0cdb0', PRODUCT_SKY);
  const productSun = new DirectionalLight('#ffffff', PRODUCT_SUN);
  productSun.position.set(2500, 6000, 3500);
  // The cartoon products' own lights don't light the room's surfaces twice: the room's surfaces
  // ignore them by layer (see buildRoom), so they stay as bright as before.
  scene.add(sky, eye, eye.target, productSky, productSun);
  return { sky, eye, productSky, productSun };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * LIGHT-01.3 / LIGHT-02: sets every light for the time of day. `wallAFacesDeg` turns the room
 * on the compass; the light from where you stand follows the camera.
 */
export function setTimeOfDay(scene: SceneLights, room: RoomLighting | null, hour: number, camera: PerspectiveCamera, target: Vector3, wallAOut: [number, number], wallAFacesDeg: number, glass: Mesh[], dayGlass: string) {
  const sun = sunAt(hour);
  const d = sun.daylight;
  scene.sky.intensity = lerp(MOON, SKY, d);
  // Morning and evening light is warmer (peach), night light moonlit blue.
  scene.sky.color.copy(MOON_COLOUR).lerp(new Color('#FFFFFF').lerp(EVENING_SKY, sun.warmth), Math.sqrt(d));
  scene.eye.intensity = FROM_EYE * lerp(0.3, 1, d);
  scene.eye.position.copy(camera.position);
  scene.eye.target.position.copy(target);
  const products = lerp(0.12, 1, d);
  scene.productSky.intensity = PRODUCT_SKY * products;
  scene.productSun.intensity = PRODUCT_SUN * products;
  for (const g of glass) (g.material as MeshBasicMaterial).color.set(dayGlass).lerp(NIGHT_GLASS, 1 - d);
  if (!room) return;
  const shows = lampShows(d);
  for (const l of room.lamps) l.light.intensity = (l.lumens / (4 * Math.PI)) * LAMP_PER_LUMEN * shows;
  for (const g of room.glows) (g.sprite.material as SpriteMaterial).opacity = lerp(0.18, 0.85, shows);
  // The sun's direction on the plan: wall A's outward direction is `wallAFacesDeg` on the compass,
  // and turning clockwise on the compass is clockwise on the plan.
  const toSun = Math.atan2(wallAOut[1], wallAOut[0]) - ((sun.bearingDeg - wallAFacesDeg) * Math.PI) / 180;
  const flat = Math.cos((sun.elevationDeg * Math.PI) / 180) * SUN_FROM_MM;
  const up = Math.sin((Math.max(0, sun.elevationDeg) * Math.PI) / 180) * SUN_FROM_MM;
  const colour = new Color('#FFF4E0').lerp(new Color('#FFAD5C'), sun.warmth);
  for (const w of room.windows) {
    const amount = sunThrough(w.bearingDeg, sun);
    w.light.intensity = SUN_STRENGTH * amount;
    w.light.visible = amount > 0;
    w.light.color.copy(colour);
    // From the sun, through the middle of the window, into the room.
    const dx = Math.cos(toSun) * flat;
    const dy = Math.sin(toSun) * flat;
    w.light.position.set(w.centre.x + dx, w.centre.y + up, w.centre.z - dy);
    w.target.position.set(w.centre.x - dx, w.centre.y - up, w.centre.z + dy);
    w.target.updateMatrixWorld();
  }
}
