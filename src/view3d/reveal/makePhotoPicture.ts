import type { Pixels } from '../../core/photo/blend';
import type { Frame } from '../../core/photo/frame';
import type { RevealScene } from '../../core/reveal/scene';
import { makePicture, type PictureJob } from './makePicture';
import type { FromWorker, ToWorker } from './revealWorker';

// REND-03.4: a room photo with the design in it. Two pictures are worked out: the room with
// everything new, and (more quickly) without, to know which shadows are new. Then they are put
// into the photo.

export interface PhotoPictureJob { done: Promise<ImageData | null>; cancel: () => void }

/** How much of the time the first picture takes, for the progress bar. */
const FIRST = 0.75;

export function makePhotoPicture(scenes: { scene: RevealScene; bare: RevealScene; mood: number }, photo: Pixels, frame: Frame | null, o: { width: number; height: number; samples: number; onProgress: (share: number) => void; bare?: { kept: Map<string, Float32Array>; key: string } }): PhotoPictureJob {
  let job: PictureJob | null = null, blender: Worker | null = null, stopped = false;
  let giveUp: () => void = () => undefined;
  const cancelled = new Promise<null>((resolve) => { giveUp = () => resolve(null); });
  const part = async (scene: RevealScene, samples: number, from: number, share: number) => {
    if (stopped) return null;
    job = makePicture(scene, { width: o.width, height: o.height, mood: scenes.mood, samples, onProgress: (p) => o.onProgress(from + p * share) });
    return job.parts;
  };
  const run = async () => {
    // DECK-01: pictures of the same walls share the light without the new things.
    const known = o.bare?.kept.get(o.bare.key);
    const made = await part(scenes.scene, o.samples, 0, known ? 1 : FIRST);
    const bare = known ?? (made && (await part(scenes.bare, Math.max(1, Math.round(o.samples / 3)), FIRST, 1 - FIRST))?.light);
    if (!made || !bare || stopped) return null;
    if (!known) o.bare?.kept.set(o.bare.key, bare);
    const worker = blender = new Worker(new URL('./revealWorker.ts', import.meta.url), { type: 'module' });
    const picture = await new Promise<Uint8ClampedArray>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<FromWorker>) => { if (e.data.did === 'blend') resolve(e.data.picture); };
      worker.onerror = (e) => reject(new Error(e.message || 'the reveal stopped'));
      const ask: ToWorker = { do: 'blend', photo, frame, layers: { w: o.width, h: o.height, picture: made.picture.data, fresh: made.fresh, light: made.light, bare } };
      worker.postMessage(ask);
    }).finally(() => worker.terminate());
    return stopped ? null : new ImageData(picture as Uint8ClampedArray<ArrayBuffer>, photo.w, photo.h);
  };
  return { done: Promise.race([run(), cancelled]), cancel: () => { stopped = true; job?.cancel(); blender?.terminate(); giveUp(); } };
}
