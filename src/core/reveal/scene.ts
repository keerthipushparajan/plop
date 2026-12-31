// REND-04: everything the reveal needs to draw one realistic picture, as plain numbers, so it can
// be handed to background workers. Made from the 3D room by view3d/reveal/revealScene.ts.
// Coordinates are three.js ones (y up, one unit = 1 mm). Colours are linear light, 0 to 1.

export type Rgb = [number, number, number];

export interface RevealTexture {
  w: number;
  h: number;
  /** RGBA bytes, top row first, in ordinary (sRGB) picture colours. Alpha 0 marks mirror glass. */
  data: Uint8ClampedArray;
  repeat: boolean;
}

export interface RevealMaterial {
  colour: Rgb;
  /** Index into `textures`, or -1. */
  texture: number;
  /** Light it gives off by itself: window glass by day, a lamp's shade when it's on. */
  emit: Rgb;
  /** True for window glass: sunlight comes in through it. */
  window: boolean;
  /** How strongly it reflects like varnish (0 none, 1 glazed), and how blurred that is (0 sharp, 1 flat). */
  coat: number;
  rough: number;
  /** REND-03.4: something the design doesn't change, so a room photo keeps showing its own. */
  keep?: boolean;
  /** Mirror glass faces this way, however its cartoon shape is rounded. */
  mirrorNormal: Rgb | null;
}

export interface RevealLamp { at: Rgb; radius: number; power: Rgb; owner: number }
/** One window (or glass door): a corner and its two sides. */
export interface RevealWindow { corner: Rgb; u: Rgb; v: Rgb; area: number; normal: Rgb; emit: Rgb }

export interface RevealCamera { at: Rgb; right: Rgb; up: Rgb; forward: Rgb; tanX: number; tanY: number }

export interface RevealScene {
  /** Nine numbers per triangle. */
  positions: Float32Array;
  normals: Float32Array;
  /** Six per triangle. */
  uvs: Float32Array;
  /** One per triangle. */
  material: Uint16Array;
  /** Which product it belongs to, or -1. A lamp's own shade doesn't block its light. */
  owner: Int16Array;
  /** 1 for walls cut away so you can see in: the camera doesn't see them, light still bounces off them. */
  cutAway: Uint8Array;
  materials: RevealMaterial[];
  textures: RevealTexture[];
  windows: RevealWindow[];
  lamps: RevealLamp[];
  /** Direction to the sun and its strength, or null when none comes in. */
  sun: { to: Rgb; light: Rgb } | null;
  /** The soft light that is everywhere, so a room without windows or lamps isn't black. */
  fill: Rgb;
  /** What comes in through an open side of the room: the rest of the home. */
  beyond: Rgb;
  camera: RevealCamera;
  /** Behind the room (the paper), as an ordinary picture colour 0 to 255. */
  background: Rgb;
  /** What shows through the windows, the same way. */
  outside: Rgb;
}
