import { BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshPhongMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace, Texture, TorusGeometry, type Material } from 'three';
import { curtainLengthMm, rodHeightMm, rodWidthMm } from '../core/room/curtain';
import { onWall, type Wall } from '../core/room/geometry';
import type { Curtain, Opening } from '../core/room/schema';
import { toThree } from './adapter';
import type { Pick3D } from './buildRoom';

// FIN-09 / FIN-09.10: a curtain on a window, door or archway, in 3D: a rod with its ends, and
// panels that hang in soft gathered folds, flaring a little towards the hem (Keerthi: "flowy and
// gathered.. not like a rug hanging on the wall"). Tied back, each panel is gathered to its side
// about two thirds down with a little fabric tie, and flares out again below it.
//
// Coordinates: a panel is laid out along the wall (t, from the wall's starting corner), up from
// the floor (z), and out from the wall into the room (into), then turned into three.js by the
// adapter like everything else on a wall.

/** A curtain ready to draw: its settings and the photos of its fabrics, rod and ends. */
export interface Curtain3D {
  curtain: Curtain;
  front: { picture: string; widthMm: number };
  back: { picture: string; widthMm: number } | null;
  rod: string | null;
  ends: string | null;
}

/** How far the rod (and so the curtain) stands off the wall, and the back layer's rod. */
const FRONT_OFF_MM = 110;
const BACK_OFF_MM = 60;
const ROD_RADIUS_MM = 14;
const END_RADIUS_MM = 32;
/** One fold every this many millimetres of gathered width, and how deep they are. */
const FOLD_EVERY_MM = 110;
const FOLD_DEPTH_MM = 34;
/** Tied back: where the tie sits (share of the length from the top) and how narrow it gathers. */
const TIE_AT = 0.62;
const TIE_SQUEEZE = 0.28;
/** A flowing pair leaves the middle open: each panel covers this share of the rod. */
const FLOWING_SHARE = 0.36;
const PLAIN_ROD = '#8A7A66';

export type CurtainImage = (url: string) => HTMLImageElement | null;

/** How narrow (share of its width) a panel is at a height v (0 top, 1 hem). */
export function squeezeAt(v: number, tied: boolean): number {
  if (!tied) return 1 + 0.06 * v; // flowing: a touch wider at the hem
  if (v <= TIE_AT) return 1 - (1 - TIE_SQUEEZE) * Math.pow(v / TIE_AT, 1.6);
  return TIE_SQUEEZE + (0.62 - TIE_SQUEEZE) * Math.pow((v - TIE_AT) / (1 - TIE_AT), 0.7);
}

/**
 * One panel's gathered surface. `outer` is the t of the edge that stays put (the rod end it is
 * pushed to), `towards` +1 or -1 for which way the panel spreads from there.
 */
function panelGeometry(w: Wall, outer: number, towards: 1 | -1, widthMm: number, topZ: number, lengthMm: number, off: number, tied: boolean, fabricWidthMm: number, repeatH: number, plain: boolean): BufferGeometry {
  const folds = Math.max(3, Math.round(widthMm / FOLD_EVERY_MM));
  const nu = folds * 8, nv = 24;
  const pos: number[] = [], uv: number[] = [], shade: number[] = [], index: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const squeeze = squeezeAt(v, tied);
    // Folds are deeper where the fabric bunches (at a tie) and swing out a little at the hem.
    const depth = plain ? FOLD_DEPTH_MM * 0.35 : FOLD_DEPTH_MM * (1 + 0.5 * v) * (tied ? 1 / Math.max(0.45, squeeze) : 1);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const t = outer + towards * u * widthMm * squeeze;
      const wave = Math.sin(u * folds * Math.PI * 2) * depth;
      const z = topZ - v * lengthMm;
      const p = toThree(onWall(w, t, off + depth + wave), z);
      pos.push(p.x, p.y, p.z);
      // The fabric is twice as wide as it hangs (FIN-09.7), so its pattern repeats that much more.
      uv.push((u * widthMm * 2) / fabricWidthMm, ((1 - v) * lengthMm) / repeatH);
      // The room is mostly lit evenly, so each fold's hollow is darkened a little by hand, in the
      // cartoon way: deepest in the hollows, lightest on the ridges.
      const k = plain ? 0.94 : 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(u * folds * Math.PI * 2));
      shade.push(k, k, k);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The fabric's picture, repeating at its true size, or its own colour while the photo is read. */
const textures = new Map<string, Texture>();
function fabricMaterial(img: HTMLImageElement | null, url: string, sheer: boolean, made: Material[]): { material: MeshPhongMaterial; repeatH: number } {
  const m = new MeshPhongMaterial({ color: '#EDE3D3', vertexColors: true, side: DoubleSide, shininess: 6, specular: new Color(0.04, 0.04, 0.04), transparent: sheer, opacity: sheer ? 0.55 : 1, depthWrite: !sheer });
  made.push(m);
  if (!img) return { material: m, repeatH: 1000 };
  let tex = textures.get(url);
  if (!tex) {
    tex = new Texture(img);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    textures.set(url, tex);
    if (textures.size > 24) { const oldest = textures.keys().next().value as string; textures.get(oldest)?.dispose(); textures.delete(oldest); }
  }
  m.map = tex;
  m.color.set('#FFFFFF');
  return { material: m, repeatH: img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1 };
}

/** The middle colour of a photo (for rods and ends), read once. */
const colours = new Map<string, string>();
function colourOf(img: HTMLImageElement | null, url: string | null): string {
  if (!img || !url) return PLAIN_ROD;
  const got = colours.get(url);
  if (got) return got;
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  if (!g) return PLAIN_ROD;
  g.drawImage(img, img.naturalWidth * 0.3, img.naturalHeight * 0.3, img.naturalWidth * 0.4, img.naturalHeight * 0.4, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data;
  let r = 0, gr = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]!; gr += d[i + 1]!; b += d[i + 2]!; }
  const n = d.length / 4;
  const hex = `#${[r, gr, b].map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`;
  colours.set(url, hex);
  return hex;
}

/** FIN-09: the curtain on one opening, as a group of meshes that pick the opening when clicked. */
export function buildCurtain(w: Wall, o: Opening, ceilingMm: number, c3: Curtain3D, image: CurtainImage, pick: Pick3D): Group {
  const g = new Group();
  const made: Material[] = [];
  const c = c3.curtain;
  const rodW = rodWidthMm(c, o), rodZ = rodHeightMm(c, o, ceilingMm), length = curtainLengthMm(c, o, ceilingMm);
  const t0 = o.fromCornerMm + o.widthMm / 2 - rodW / 2, t1 = t0 + rodW;
  const tied = c.tie === 'tied';
  const add = (m: Mesh) => { m.userData = { pick }; g.add(m); };

  // The rod (or rods, for a double curtain) and its ends.
  const rodColour = colourOf(c3.rod ? image(c3.rod) : null, c3.rod);
  const rodAt = (off: number, r: number) => {
    const geo = new CylinderGeometry(r, r, rodW, 16);
    // A cylinder stands up y; lay it along the wall.
    geo.rotateZ(Math.PI / 2);
    geo.rotateY(-Math.atan2(-w.along[1], w.along[0]));
    const mid = toThree(onWall(w, (t0 + t1) / 2, off), rodZ);
    geo.translate(mid.x, mid.y, mid.z);
    const m = new MeshPhongMaterial({ color: rodColour, shininess: 60, specular: new Color(0.3, 0.3, 0.3) });
    made.push(m);
    add(new Mesh(geo, m));
  };
  rodAt(FRONT_OFF_MM, ROD_RADIUS_MM);
  if (c3.back) rodAt(BACK_OFF_MM, ROD_RADIUS_MM * 0.7);
  const endColour = c3.ends ? colourOf(image(c3.ends), c3.ends) : rodColour;
  for (const t of [t0 - END_RADIUS_MM * 0.6, t1 + END_RADIUS_MM * 0.6]) {
    const geo = new SphereGeometry(c3.ends ? END_RADIUS_MM : ROD_RADIUS_MM * 1.6, 16, 12);
    const at = toThree(onWall(w, t, FRONT_OFF_MM), rodZ);
    geo.translate(at.x, at.y, at.z);
    const m = new MeshPhongMaterial({ color: endColour, shininess: 60, specular: new Color(0.3, 0.3, 0.3) });
    made.push(m);
    add(new Mesh(geo, m));
  }

  // FIN-09.9: the back layer hangs straight across the whole rod, behind the front layer.
  if (c3.back) {
    const img = image(c3.back.picture);
    const { material, repeatH } = fabricMaterial(img, c3.back.picture, true, made);
    add(new Mesh(panelGeometry(w, t0, 1, rodW, rodZ - 20, length, BACK_OFF_MM - 20, false, c3.back.widthMm, c3.back.widthMm * repeatH, true), material));
  }

  // The front layer: a pair pushed to both ends, or one panel at the start of the rod.
  const img = image(c3.front.picture);
  const { material, repeatH } = fabricMaterial(img, c3.front.picture, false, made);
  const share = tied ? 0.5 : c.panels === 'pair' ? FLOWING_SHARE : 0.5;
  const panelW = rodW * share;
  const sides: [number, 1 | -1][] = c.panels === 'pair' ? [[t0, 1], [t1, -1]] : [[t0, 1]];
  for (const [outer, towards] of sides) {
    add(new Mesh(panelGeometry(w, outer, towards, panelW, rodZ - 25, length, FRONT_OFF_MM - FOLD_DEPTH_MM, tied, c3.front.widthMm, c3.front.widthMm * repeatH, false), material));
    if (tied) {
      // FIN-09.10: a little fabric tie round the gathered panel.
      const width = panelW * TIE_SQUEEZE;
      const tie = new TorusGeometry(1, 0.22, 8, 24);
      tie.rotateX(Math.PI / 2);
      tie.scale(width / 2 + 30, 110, FOLD_DEPTH_MM * 2.4);
      tie.rotateY(-Math.atan2(-w.along[1], w.along[0]));
      const at = toThree(onWall(w, outer + towards * width / 2, FRONT_OFF_MM + FOLD_DEPTH_MM * 0.5), rodZ - 25 - length * TIE_AT);
      tie.translate(at.x, at.y, at.z);
      const band = material.clone();
      band.color.multiplyScalar(0.62);
      band.vertexColors = false;
      made.push(band);
      add(new Mesh(tie, band));
    }
  }
  g.userData.materials = made;
  return g;
}
