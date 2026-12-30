import type { Group, PerspectiveCamera, WebGLRenderer } from 'three';
import { insideView, sideOf, type RevealView, type Side } from '../../core/reveal/view';
import type { RevealScene } from '../../core/reveal/scene';
import { sunAt } from '../../core/room/light';
import type { ShownProduct } from '../../core/room/products';
import { fromThree, toThree } from '../adapter';
import { buildRoom, disposeRoom, type Room3D, type RoomColours } from '../buildRoom';
import { EYE_MM, facingEye, fovFor, nearestFacedWall } from '../camera';
import type { ProductLook } from '../cartoonProduct';
import { finishImage } from '../finishTexture';
import { lookOnce } from '../productLook';
import { realPhotoOf, type RealPhoto } from './realPhoto';
import { revealScene } from './revealScene';

// REND-04: what the 3D view hands to the reveal: the view on screen, the cartoon as it looks from
// any view (the "before"), and the same view as numbers for the picture maker (the "after").

export interface RevealSource {
  view: () => RevealView;
  pane: () => { width: number; height: number };
  /** The same view from the other side of the walls (REND-04.9). */
  other: (from: RevealView) => RevealView;
  side: (v: RevealView) => Side;
  prepare: (v: RevealView, hour: number, size: { width: number; height: number }) => Promise<{ before: string; scene: RevealScene; mood: number }>;
  /** REND-03.1: the room from where a photo was taken, with and without what is new in it. */
  photo: (v: RevealView, hour: number, size: { width: number; height: number }) => Promise<{ scene: RevealScene; bare: RevealScene; mood: number }>;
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
export function revealSource(stage: () => Stage | null, now: () => Now, draw: (group: Group, hour: number) => void): RevealSource {
  const s = () => { const got = stage(); if (!got) throw new Error('no 3d view'); return got; };
  /** Every product's cartoon shape and real photo, ready to use. */
  const dressed = async () => {
    const { room: shown, showCeiling } = now();
    const room = { ...shown, compare: null }, products = now().products.map((p) => ({ ...p, warned: false }));
    const looks = new Map<string, ProductLook | null>(), photos = new Map<string, RealPhoto | null>();
    for (const p of products) {
      looks.set(p.id, await lookOnce(p));
      photos.set(p.id, await realPhotoOf(p, looks.get(p.id)!));
    }
    return { room, products, showCeiling, look: (p: ShownProduct) => looks.get(p.id) ?? null, photo: (p: ShownProduct) => photos.get(p.id) ?? null, image: (url: string) => finishImage(url, () => undefined) };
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
      const { room, products, showCeiling, look, photo, image } = await dressed();
      const { renderer, camera, colours } = s();
      const made = camera.clone();
      aim(made, v, size.width / size.height);

      // The "before": the cartoon from exactly this view, with nothing selected or outlined in orange.
      const keep = { at: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, aspect: camera.aspect, ratio: renderer.getPixelRatio(), w: renderer.domElement.clientWidth, h: renderer.domElement.clientHeight };
      const group = buildRoom(room, colours, null, { list: products, look }, image);
      let before: string;
      try {
        aim(camera, v, size.width / size.height);
        renderer.setPixelRatio(1);
        renderer.setSize(size.width, size.height, false);
        draw(group, hour);
        before = renderer.domElement.toDataURL('image/png');
      } finally {
        disposeRoom(group);
        camera.position.copy(keep.at); camera.quaternion.copy(keep.turn); camera.fov = keep.fov; camera.aspect = keep.aspect;
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        renderer.setPixelRatio(keep.ratio);
        renderer.setSize(keep.w, keep.h, false);
      }
      const scene = revealScene({ room, products, look, photo, image, colours, camera: made, showCeiling, hour });
      return { before, scene, mood: moodAt(hour) };
    },
    photo: async (v, hour, size) => {
      const inThere = await dressed(), { camera, colours } = s(), made = camera.clone();
      aim(made, v, size.width / size.height);
      const input = { ...inThere, colours, camera: made, showCeiling: true, hour, forPhoto: true };
      return { scene: revealScene(input), bare: revealScene({ ...input, bare: true }), mood: moodAt(hour) };
    },
  };
}

