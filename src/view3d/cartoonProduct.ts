import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DataTexture, Group, Mesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter, RepeatWrapping, RGBAFormat, type Texture, Vector3 } from 'three';
import type { CartoonColourRole } from '../core/product/schema';
import { categoryColour, cartoonParts, shapeFor, type CartoonPart } from '../core/product/cartoon';
import { inkHull } from '../core/product/inkHull';
import { retroGrade, type Palette } from '../core/product/palette';
import { BOXY_SECTION, ROUND_SECTION, shapeFromOutline, sideOutlineOfParts, type Outline } from '../core/product/silhouette';
import type { ShownProduct } from '../core/room/products';

// VIEW-05: a product drawn as a cute cartoon of itself. Rounded parts from core/product/cartoon,
// soft three-step shading, an ink outline, and colours (and pattern) from its own photo.
// Parts are built in the product's own millimetres (x right, y up, z towards its front),
// which matches three.js once the group is turned and placed (see buildRoom).

/** What PLOP learned from a product's photo (see productLook.ts). */
export interface ProductLook {
  palette: Palette;
  /** VIEW-05.6: the patterned middle of the photo, repeated over the fabric. */
  pattern: Texture | null;
  /** The whole photo, for rugs (VIEW-05.6). */
  photo: Texture | null;
  /** VIEW-05.16: the product's outline from its front (and side) photo, and the photo in cartoon colours. */
  shape?: { front: Outline; side: Outline | null; texture: Texture } | null;
}

const OUTLINE_MM = 10;
/** PROD-02.6: mirror glass is always a pale silvery blue, whatever the photo shows in it. */
const MIRROR_GLASS = '#CFE4EC';
/** One repeat of a pattern covers this much fabric. */
const PATTERN_TILE_MM = 350;

// Three tones of light: shadow, mid and lit, for a soft cartoon look.
const gradient = (() => {
  const t = new DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, RGBAFormat);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
})();

/**
 * A box with rounded edges: a many-segment box whose points are pulled onto a rounded shell.
 * Normals point straight out of the shell, so the outline (pushed out along them) has no gaps.
 * Texture coordinates are laid flat on each side in millimetres / `tile`, so a pattern keeps
 * its size on every part; with `fit`, the top shows the picture once, edge to edge (rugs).
 */
function roundedBox([w, h, d]: [number, number, number], r: number, tile: number, fit: false | 'top' | 'front' = false): BufferGeometry {
  const g = new BoxGeometry(w, h, d, 4, 4, 4);
  const pos = g.attributes.position!, nor = g.attributes.normal!, uv = g.attributes.uv!;
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  const v = new Vector3(), c = new Vector3(), n = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
    n.subVectors(v, c);
    if (n.lengthSq() < 1e-9 || r <= 0) n.fromBufferAttribute(nor, i); else n.normalize();
    const p = r > 0 ? c.clone().addScaledVector(n, r) : v;
    pos.setXYZ(i, p.x, p.y, p.z);
    nor.setXYZ(i, n.x, n.y, n.z);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    if (fit === 'top') uv.setXY(i, p.x / w + 0.5, 0.5 - p.z / d);
    else if (fit === 'front') uv.setXY(i, p.x / w + 0.5, p.y / h + 0.5);
    else if (ay >= ax && ay >= az) uv.setXY(i, p.x / tile, p.z / tile);
    else if (ax >= az) uv.setXY(i, p.z / tile, p.y / tile);
    else uv.setXY(i, p.x / tile, p.y / tile);
  }
  return g;
}

/** The outline: the same shape pushed out a little, drawn from the inside in ink. */
function outlineOf(part: CartoonPart, geometry: BufferGeometry, colour: string): Mesh {
  const material = new MeshBasicMaterial({ color: colour, side: BackSide });
  if (part.form === 'cylinder') {
    const m = new Mesh(geometry, material);
    m.scale.set((part.size[0] + 2 * OUTLINE_MM) / part.size[0], (part.size[1] + 2 * OUTLINE_MM) / part.size[1], (part.size[2] + 2 * OUTLINE_MM) / part.size[2]);
    return m;
  }
  const g = geometry.clone();
  const pos = g.attributes.position!, nor = g.attributes.normal!;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * OUTLINE_MM, pos.getY(i) + nor.getY(i) * OUTLINE_MM, pos.getZ(i) + nor.getZ(i) * OUTLINE_MM);
  return new Mesh(g, material);
}

/** The colours a product is drawn in: from its photo, or its category's cheerful colour. */
// VIEW-05.12: colours picked by hand win, exactly as picked (no retro grade on top).
export function coloursFor(p: Pick<ShownProduct, 'category' | 'colours'>, look: ProductLook | null): Record<CartoonColourRole, string> {
  return { ...photoColoursFor(p, look), ...p.colours };
}

/** The colours from the photo alone (or the category's colour), before any picked by hand. */
export function photoColoursFor(p: Pick<ShownProduct, 'category'>, look: ProductLook | null): Record<CartoonColourRole, string> {
  if (look) {
    const { main, accent, trim, light, edge } = look.palette;
    return { main: retroGrade(main), accent: retroGrade(accent), trim: retroGrade(trim), light: retroGrade(light), edge: retroGrade(edge) };
  }
  const main = categoryColour(p.category);
  return { main, accent: retroGrade(main), trim: '#5A3A20', light: '#F6EFE6', edge: main };
}

/**
 * The cartoon meshes of one product, centred on its footprint with the floor at y = 0.
 * `outline` is the ink colour, or blue when selected, or orange when it has something to check.
 */
export function cartoonProduct(p: ShownProduct, look: ProductLook | null, outline: string, pick: unknown): Group {
  if (look?.shape && usesPhotoShape(p)) return photoShapedProduct(p, look, outline, pick);
  const g = new Group();
  const colours = coloursFor(p, look);
  const parts = cartoonParts({ shape: p.shape, category: p.category, widthMm: p.widthMm, depthMm: p.depthMm, heightMm: p.heightMm, name: p.name, notes: p.notes });
  for (const part of parts) {
    const geometry = part.form === 'cylinder'
      ? new CylinderGeometry(0.5, 0.5, 1, 32).scale(part.size[0], part.size[1], part.size[2])
      : roundedBox(part.size, part.roundMm, PATTERN_TILE_MM, part.role === 'photo' ? (part.photoOnFront ? 'front' : 'top') : false);
    // A main colour picked by hand replaces the photo's pattern (and a rug's photo) with that colour.
    const pickedMain = !!p.colours?.main;
    const photo = part.role === 'photo' && !pickedMain ? look?.photo ?? null : null;
    const pattern = part.patterned && look?.pattern && !pickedMain ? look.pattern : null;
    const material = new MeshToonMaterial({
      color: photo || pattern ? '#ffffff' : part.role === 'photo' ? colours.main : part.role === 'glass' ? MIRROR_GLASS : colours[part.role],
      map: photo ?? pattern, gradientMap: gradient,
    });
    const mesh = new Mesh(geometry, material);
    const line = outlineOf(part, geometry, outline);
    for (const m of [mesh, line]) { m.position.set(...part.at); m.userData = { pick }; g.add(m); }
  }
  return g;
}

/** Repeating settings for a pattern texture made from a photo patch. */
export function asPattern(t: Texture): Texture {
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** VIEW-05.16: products shaped from their photo; rugs and very flat things keep their flat shape. */
// Wall art shows its picture flat in its frame instead (PROD-02.6).
export const usesPhotoShape = (p: Pick<ShownProduct, 'shape' | 'category' | 'widthMm' | 'heightMm' | 'name' | 'notes'>) =>
  shapeFor(p) !== 'rug' && shapeFor(p) !== 'art' && p.heightMm > 30;

// Built shapes are kept per look and size, so dragging a product doesn't rebuild its mesh. They
// are marked `kept`, so disposeRoom leaves them for the next drawing.
const built = new WeakMap<ProductLook, Map<string, { body: BufferGeometry; hull: BufferGeometry }>>();

/** Furniture that is boxy from the side: without a side photo, its ready-made shape gives the side view. */
const boxy = (p: Parameters<typeof usesPhotoShape>[0]) => {
  const s = shapeFor(p);
  return s === 'sofa' || s === 'chair' || s === 'bed' || s === 'shelf' || s === 'mirror' || s === 'curtain' || (s === 'box' && p.category === 'Storage');
};

function shapeGeometry(look: ProductLook, p: ShownProduct) {
  const w = p.widthMm, d = p.depthMm, h = p.heightMm, isBoxy = boxy(p);
  const key = `${w}|${d}|${h}|${isBoxy}|${shapeFor(p)}`;
  let sizes = built.get(look);
  if (!sizes) { sizes = new Map(); built.set(look, sizes); }
  const found = sizes.get(key);
  if (found) return found;
  const parts = () => cartoonParts({ shape: p.shape, category: p.category, widthMm: w, depthMm: d, heightMm: h, name: p.name, notes: p.notes });
  const side = look.shape!.side ?? (isBoxy ? sideOutlineOfParts(parts(), d, h) : null);
  const mesh = shapeFromOutline(look.shape!.front, side, w, d, h, isBoxy ? BOXY_SECTION : ROUND_SECTION);
  const body = new BufferGeometry();
  body.setAttribute('position', new BufferAttribute(mesh.positions, 3));
  body.setAttribute('uv', new BufferAttribute(mesh.uvs, 2));
  body.setIndex(new BufferAttribute(mesh.indices, 1));
  body.computeVertexNormals();
  // The ink outline: the same shape pushed out along its softened normals (VIEW-05.18), so it
  // shows only round the edge and never as specks on the cartoon.
  const hull = new BufferGeometry();
  hull.setAttribute('position', new BufferAttribute(inkHull(mesh.positions, mesh.indices, OUTLINE_MM), 3));
  hull.setIndex(new BufferAttribute(mesh.indices, 1));
  body.userData.kept = hull.userData.kept = true;
  const made = { body, hull };
  if (sizes.size > 8) sizes.clear();
  sizes.set(key, made);
  return made;
}

/** VIEW-05.16: the product's own outline grown into 3D, in its photo's cartoon colours. */
function photoShapedProduct(p: ShownProduct, look: ProductLook, outline: string, pick: unknown): Group {
  const g = new Group();
  const { body, hull } = shapeGeometry(look, p);
  // VIEW-05.12: a main colour picked by hand paints the whole shape in that colour.
  const picked = p.colours?.main;
  const material = new MeshToonMaterial({ color: picked ?? '#ffffff', map: picked ? null : look.shape!.texture, gradientMap: gradient });
  const mesh = new Mesh(body, material);
  const line = new Mesh(hull, new MeshBasicMaterial({ color: outline, side: BackSide }));
  for (const m of [mesh, line]) { m.userData = { pick }; g.add(m); }
  return g;
}
