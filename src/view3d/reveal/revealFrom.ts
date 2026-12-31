import type { Group, PerspectiveCamera, WebGLRenderer } from 'three';
import { insideView, sideOf, type RevealView, type Side } from '../../core/reveal/view';
import type { RevealScene } from '../../core/reveal/scene';
import { sunAt } from '../../core/room/light';
import type { ShownProduct } from '../../core/room/products';
import { fromThree, toThree } from '../adapter';
import { buildRoom, disposeRoom, type FinishImage, type Room3D, type RoomColours } from '../buildRoom';
import { EYE_MM, facingEye, fovFor, nearestFacedWall } from '../camera';
import type { ProductLook } from '../cartoonProduct';
import { finishImage } from '../finishTexture';
import { lookOnce } from '../productLook';
import { withPhotos } from '../roomPicture';
import { realPhotoOf, type RealPhoto } from './realPhoto';
import { revealScene } from './revealScene';

// REND-04: what the 3D view hands to the reveal: the view on screen, the cartoon as it looks from
// any view (the "before"), and the same view as numbers for the picture maker (the "after").

/** DECK-01: another design to show instead of the room's own. */
export interface OtherDesign { room: Room3D; products: readonly ShownProduct[] }

export interface RevealSource {
  view: () => RevealView;
  pane: () => { width: number; height: number };
  /** The same view from the other side of the walls (REND-04.9). */
  other: (from: RevealView) => RevealView;
  side: (v: RevealView) => Side;
  prepare: (v: RevealView, hour: number, size: { width: number; height: number }) => Promise<{ before: string; scene: RevealScene; mood: number }>;
  /** DECK-01.6: another design from this view, as numbers for the picture maker, or as the cartoon (on its own canvas). */
  scene: (v: RevealView, hour: number, size: { width: number; height: number }, other: OtherDesign) => Promise<{ scene: RevealScene; mood: number }>;
  cartoon: (v: RevealView, hour: number, size: { width: number; height: number }, other: OtherDesign) => Promise<HTMLCanvasElement>;
  /** REND-03.1: the room from where a photo was taken, with and without what is new in it. */
  photo: (v: RevealView, hour: number, size: { width: number; height: number }, other?: OtherDesign) => Promise<{ scene: RevealScene; bare: RevealScene; mood: number }>;
}

interface Stage { renderer: WebGLRenderer; camera: PerspectiveCamera; target: { x: number; y: number; z: number }; colours: RoomColours }
interface Now { room: Room3D; products: readonly ShownProduct[]; showCeiling: boolean }

/** How bright the finished picture is: a night picture stays a little darker than a day one. */
const moodAt = (hour: number) => 0.68 + 0.16 * sunAt(hour).daylight;

export const aim = (camera: PerspectiveCamera, v: RevealView, aspect: number) => {
  camera.position.copy(toThree([v.at[0], v.at[1]], v.at[2]));
  camera.lookAt(toThree([v.to[0], v.to[1]], v.to[2]));
  camera.rotateZ(((v.rollDeg ?? 0) * Math.PI) / 180);
  camera.fov = v.fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
};

/** `draw` draws this group once, at this hour, with the camera as it stands. */
export function revealSource(stage: () => Stage | null, now: () => Now, draw: (group: Group, hour: number, room: Room3D) => void): RevealSource {
  const s = () => { const got = stage(); if (!got) throw new Error('no 3d view'); return got; };
  /** Every product's cartoon shape and real photo, ready to use. */
  const dressed = async (other?: OtherDesign) => {
    const { showCeiling } = now();
    const { room: shown, products: list } = other ?? now(), room = { ...shown, compare: null }, products = list.map((p) => ({ ...p, warned: false }));
    const looks = new Map<string, ProductLook | null>(), photos = new Map<string, RealPhoto | null>();
    for (const p of products) {
      looks.set(p.id, await lookOnce(p));
      photos.set(p.id, await realPhotoOf(p, looks.get(p.id)!));
    }
    return { room, products, showCeiling, look: (p: ShownProduct) => looks.get(p.id) ?? null, photo: (p: ShownProduct) => photos.get(p.id) ?? null, image: (url: string) => finishImage(url, () => undefined) };
  };
  /** The cartoon from exactly this view, with nothing selected. The view on screen is put back at once. */
  const drawn = (v: RevealView, hour: number, size: { width: number; height: number }, { room, products, look }: Awaited<ReturnType<typeof dressed>>, image: FinishImage): HTMLCanvasElement => {
    const { renderer, camera, colours } = s();
    const keep = { at: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, aspect: camera.aspect, ratio: renderer.getPixelRatio(), w: renderer.domElement.clientWidth, h: renderer.domElement.clientHeight };
    const group = buildRoom(room, colours, null, { list: products, look }, image);
    const out = document.createElement('canvas');
    out.width = size.width; out.height = size.height;
    try {
      aim(camera, v, size.width / size.height);
      renderer.setPixelRatio(1);
      renderer.setSize(size.width, size.height, false);
      draw(group, hour, room);
      out.getContext('2d')!.drawImage(renderer.domElement, 0, 0, size.width, size.height);
    } finally {
      disposeRoom(group);
      camera.position.copy(keep.at); camera.quaternion.copy(keep.turn); camera.fov = keep.fov; camera.aspect = keep.aspect;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.setPixelRatio(keep.ratio);
      renderer.setSize(keep.w, keep.h, false);
    }
    return out;
  };
  return {
    view: () => ({ at: fromThree(s().camera.position), to: fromThree(s().target), fov: s().camera.fov }),
    pane: () => { const c = s().renderer.domElement; return { width: c.clientWidth, height: c.clientHeight }; },
    side: (v) => sideOf(now().room, v.at),
    other: (from) => {
      const { room, products } = now();
      if (sideOf(room, from.at) === 'outside') return insideView(room, products, from);
      const eye = facingEye(room.shape, nearestFacedWall(room.shape, [from.at[0], from.at[1]], [from.to[0], from.to[1]]));
      return { at: [...eye.position, EYE_MM], to: [...eye.target, EYE_MM], fov: fovFor(s().camera.aspect) };
    },
    prepare: async (v, hour, size) => {
      const inThere = await dressed(), { camera, colours } = s(), made = camera.clone();
      aim(made, v, size.width / size.height);
      const before = drawn(v, hour, size, inThere, inThere.image).toDataURL('image/png');
      return { before, scene: revealScene({ ...inThere, colours, camera: made, hour }), mood: moodAt(hour) };
    },
    scene: async (v, hour, size, other) => {
      const inThere = await dressed(other), { camera, colours } = s(), made = camera.clone();
      aim(made, v, size.width / size.height);
      return { scene: await withPhotos((image) => revealScene({ ...inThere, image, colours, camera: made, hour })), mood: moodAt(hour) };
    },
    cartoon: async (v, hour, size, other) => {
      const inThere = await dressed(other);
      return withPhotos((image) => drawn(v, hour, size, inThere, image));
    },
    photo: async (v, hour, size, other) => {
      const inThere = await dressed(other), { camera, colours } = s(), made = camera.clone();
      aim(made, v, size.width / size.height);
      return withPhotos((image) => {
        const input = { ...inThere, image, colours, camera: made, showCeiling: true, hour, forPhoto: true };
        return { scene: revealScene(input), bare: revealScene({ ...input, bare: true }), mood: moodAt(hour) };
      });
    },
  };
}
