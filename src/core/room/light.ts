import type { ProductCategory, ProductShape } from '../product/schema';
import { walls, type Wall } from './geometry';
import type { Opening, PlacedProduct, PlacedLight, RoomShape } from './schema';

// LIGHT-01 / LIGHT-02: lights in the room and daylight by time of day. Pure maths, no Three.js.
// Compass bearings are degrees clockwise from north (0 north, 90 east, 180 south, 270 west).
// Plan coordinates as everywhere (CLAUDE.md 9.3): x right, y up the plan, millimetres.

const DEG = Math.PI / 180;

/** LIGHT-01.0: the warmth choices, warm to cool. */
export const WARMTHS = [2700, 3000, 4000, 6500] as const;
export const MIN_LUMENS = 50;
export const MAX_LUMENS = 10_000;
/** LIGHT-03.1: how many lights really light the room; the rest only glow. */
export const MAX_REAL_LIGHTS = 12;

/** LIGHT-01.0: a product is a light when it is in Lighting or drawn as a lamp. */
export const isLight = (p: { category: ProductCategory; shape: ProductShape }, drawn?: ProductShape) =>
  p.category === 'Lighting' || p.shape === 'lamp' || drawn === 'lamp';

/** LIGHT-01.0: the bulb a new light starts with. */
export function defaultLight(mount: PlacedProduct['mount'], heightMm: number): PlacedLight {
  const lumens = mount === 'ceiling' ? 800 : mount === 'floor' && heightMm >= 1000 ? 450 : 300;
  return { on: true, lumens, kelvin: 2700 };
}

/** The light's bulb: its own if set, otherwise the one it starts with. */
export const lightOf = (placed: Pick<PlacedProduct, 'light' | 'mount'>, heightMm: number): PlacedLight => placed.light ?? defaultLight(placed.mount, heightMm);

/** Keeps a typed brightness within what a bulb can be. */
export const tidyLumens = (lm: number) => Math.round(Math.min(MAX_LUMENS, Math.max(MIN_LUMENS, lm)));

/**
 * Colour of a bulb of this warmth, as #RRGGBB (Tanner Helland's fit of the black-body colours,
 * good from 1000 K to 40000 K).
 */
export function kelvinHex(kelvin: number): string {
  const t = Math.min(400, Math.max(10, kelvin / 100));
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const hex = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
}

/** LIGHT-02.1: the slider's range and quick buttons, in hours (13.5 is 1:30 pm). */
export const FIRST_HOUR = 6;
export const LAST_HOUR = 23;
export const TIMES = [
  { name: 'morning', hour: 8 },
  { name: 'midday', hour: 13 },
  { name: 'evening', hour: 17.5 },
  { name: 'night', hour: 22 },
] as const;
export type TimeName = (typeof TIMES)[number]['name'];
export const OPENING_HOUR = 13;

/** LIGHT-02.1: the name shown above the slider. */
export function timeName(hour: number): TimeName {
  if (hour < 11) return 'morning';
  if (hour < 16) return 'midday';
  if (hour < 20.5) return 'evening';
  return 'night';
}

const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Sun {
  /** Compass bearing of the sun. */
  bearingDeg: number;
  /** Height of the sun above the horizon (negative below it). */
  elevationDeg: number;
  /** How much daylight there is: 1 in full day, 0 at night. */
  daylight: number;
  /** How warm (orange) the sunlight is: 0 white at noon, 1 at sunrise and sunset. */
  warmth: number;
}

/**
 * LIGHT-02.3: a simple sun: rises in the east at 6 am, in the south at noon, sets in the west
 * at 6 pm, 65° high at most. Good enough to see which windows get sun and when; not an almanac.
 */
export function sunAt(hour: number): Sun {
  const elevationDeg = 65 * Math.sin(((hour - 6) / 12) * Math.PI);
  return {
    bearingDeg: (((90 + (hour - 6) * 15) % 360) + 360) % 360,
    elevationDeg,
    daylight: smoothstep(-4, 25, elevationDeg),
    warmth: 1 - smoothstep(5, 35, elevationDeg),
  };
}

/** LIGHT-02.3: the eight directions wall A can face. */
export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type CompassPoint = (typeof COMPASS)[number];
export const compassPoint = (deg: number): CompassPoint => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;

/** LIGHT-02.7: windows and glass doors let daylight in. */
export const letsDaylightIn = (o: Pick<Opening, 'kind' | 'glass' | 'hidden'>) => !o.hidden && (o.kind === 'window' || (o.kind === 'door' && o.glass));

/** Plan direction a wall faces out of the room (away from its inside). */
const outward = (w: Wall): [number, number] => [-w.inward[0], -w.inward[1]];

/**
 * LIGHT-02.3: the compass bearing each wall faces (looking out through it), given the way wall
 * A faces. Turning clockwise on the plan (y up) is turning clockwise on the compass.
 */
export function wallBearings(shape: RoomShape, wallAFacesDeg: number): number[] {
  const ws = walls(shape);
  const a = ws[0];
  if (!a) return [];
  const [ax, ay] = outward(a);
  const angleA = Math.atan2(ay, ax);
  return ws.map((w) => {
    const [x, y] = outward(w);
    const clockwise = (angleA - Math.atan2(y, x)) / DEG;
    return Math.round(((((wallAFacesDeg + clockwise) % 360) + 360) % 360) * 10) / 10;
  });
}

/** ROOM-09.1: the bearing wall A must face for wall `index` to face `deg`. */
export function wallAFacing(shape: RoomShape, index: number, deg: number): number {
  const turn = wallBearings(shape, 0)[index] ?? 0;
  return Math.round(((((deg - turn) % 360) + 360) % 360) * 10) / 10 % 360;
}

/** ROOM-09.3: where north points on the plan, as degrees clockwise from straight up. */
export function northOnPlan(shape: RoomShape, wallAFacesDeg: number): number {
  const a = walls(shape)[0];
  if (!a) return 0;
  const [x, y] = outward(a);
  return ((((90 - Math.atan2(y, x) / DEG - wallAFacesDeg) % 360) + 360) % 360);
}

/** LIGHT-02.3: how much sun comes straight in through a window facing `bearingDeg` (0 to 1). */
export function sunThrough(bearingDeg: number, sun: Sun): number {
  if (sun.elevationDeg <= 0) return 0;
  const facing = Math.cos((sun.bearingDeg - bearingDeg) * DEG);
  return Math.max(0, facing) * smoothstep(0, 8, sun.elevationDeg);
}

/**
 * LIGHT-01.3: how strongly a light shows against the daylight. Your eyes get used to bright
 * daylight, so at midday a lamp counts for a quarter of what it does at night.
 */
export const lampShows = (daylight: number) => 1 - 0.75 * daylight;

/**
 * LIGHT-02.4: how shiny each finish looks (Phong shininess and how strong the shine is).
 * Chalk has no shine; gloss a small bright one.
 */
export const FINISH_SHINE: Record<'chalk' | 'matte' | 'eggshell' | 'satin' | 'gloss', { shininess: number; specular: number }> = {
  chalk: { shininess: 1, specular: 0 },
  matte: { shininess: 4, specular: 0.1 },
  eggshell: { shininess: 25, specular: 0.3 },
  satin: { shininess: 60, specular: 0.55 },
  gloss: { shininess: 220, specular: 0.9 },
};

/** LIGHT-03.1: which lights really light the room: the brightest switched-on ones, up to the cap. */
export function realLights<T extends { light: PlacedLight }>(lights: readonly T[]): T[] {
  return lights.filter((l) => l.light.on).sort((a, b) => b.light.lumens - a.light.lumens).slice(0, MAX_REAL_LIGHTS);
}
