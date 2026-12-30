import type { RevealScene } from '../../core/reveal/scene';
import { newTally, type Tally } from '../../core/reveal/trace';
import type { FromWorker, ToWorker } from './revealWorker';

// REND-04: shares the picture out over the computer's processor cores, one strip of rows at a
// time, and puts it together. Cancelling stops every helper at once.

export interface PictureParts { picture: ImageData; fresh: Float32Array; light: Float32Array }

export interface PictureJob {
  /** Resolves with the finished picture, or null when cancelled. */
  done: Promise<ImageData | null>;
  /** REND-03.4: the same, with what is needed to put it into a photo. */
  parts: Promise<PictureParts | null>;
  cancel: () => void;
}

const ROWS = 24;
const FIELDS = [['light', 3], ['shine', 3], ['colour', 3], ['glow', 3], ['normal', 3], ['depth', 1], ['cover', 1], ['glass', 1], ['square', 1], ['kept', 1]] as const;

export function makePicture(scene: RevealScene, o: { width: number; height: number; samples: number; mood: number; onProgress?: (share: number) => void; onPreview?: (picture: ImageData) => void; helpers?: number }): PictureJob {
  const { width: w, height: h, samples } = o;
  // One core is left free, so plop. and the rest of the computer keep running smoothly.
  const count = o.helpers ?? Math.max(1, Math.min(10, (navigator.hardwareConcurrency || 4) - 1));
  const workers = Array.from({ length: count }, () => new Worker(new URL('./revealWorker.ts', import.meta.url), { type: 'module' }));
  let stopped = false;
  let finish: (p: PictureParts | null) => void = () => undefined, fail: (e: unknown) => void = () => undefined;
  const parts = new Promise<PictureParts | null>((resolve, reject) => { finish = resolve; fail = reject; });
  const close = () => { stopped = true; for (const k of workers) k.terminate(); };
  const ask = <D extends FromWorker['did']>(k: Worker, m: ToWorker, transfer: Transferable[] = []) => new Promise<Extract<FromWorker, { did: D }>>((resolve, reject) => {
    k.onmessage = (e: MessageEvent<Extract<FromWorker, { did: D }>>) => resolve(e.data);
    k.onerror = (e) => reject(new Error(e.message || 'the reveal stopped'));
    k.postMessage(m, transfer);
  });
  const tally = newTally(w * h);
  const run = async () => {
    const first = await ask<'open'>(workers[0]!, { do: 'open', scene, bvh: null });
    await Promise.all(workers.slice(1).map((k) => ask<'open'>(k, { do: 'open', scene, bvh: first.bvh })));
    // Passes over the whole picture: a rough one first, so there is something to see early.
    const passes: number[] = [];
    for (let left = samples, size = Math.min(4, samples); left > 0; left -= size, size = Math.min(left, 16)) passes.push(Math.min(size, left));
    const jobs: { y0: number; y1: number; first: number; samples: number }[] = [];
    let from = 0;
    for (const p of passes) { for (let y = 0; y < h; y += ROWS) jobs.push({ y0: y, y1: Math.min(h, y + ROWS), first: from, samples: p }); from += p; }
    let next = 0, rays = 0;
    const all = samples * h;
    await Promise.all(workers.map(async (k) => {
      while (next < jobs.length && !stopped) {
        const id = next++, j = jobs[id]!;
        const got = await ask<'rows'>(k, { do: 'rows', id, w, h, ...j });
        for (const [f, n] of FIELDS) { const to = tally[f], add = got.tally[f], at = j.y0 * w * n; for (let i = 0; i < add.length; i++) to[at + i]! += add[i]!; }
        rays += j.samples * (j.y1 - j.y0);
        o.onProgress?.(rays / all);
      }
    }));
    if (stopped) return;
    const made = await ask<'develop'>(workers[0]!, { do: 'develop', tally: tally as Tally, w, h, samples, mood: o.mood, background: scene.background, outside: scene.outside, tidy: true }, FIELDS.map(([f]) => tally[f].buffer as ArrayBuffer));
    close();
    finish({ picture: new ImageData(made.picture as Uint8ClampedArray<ArrayBuffer>, w, h), fresh: made.fresh, light: made.light });
  };
  run().catch((e: unknown) => { if (!stopped) { close(); fail(e); } });
  return { parts, done: parts.then((p) => p && p.picture), cancel: () => { if (!stopped) { close(); finish(null); } } };
}
