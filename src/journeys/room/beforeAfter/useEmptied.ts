import { useEffect, useRef, useState } from 'react';
import { CLEAR_LONGEST } from '../../../core/photo/clear';
import { covered, type LineUp } from '../../../core/photo/lineUp';
import type { Emptying, PhotoMatch, RoomFile } from '../../../core/room/schema';
import type { EmptyAnswer, EmptyAsk } from './emptyWorker';
import { beforeAfterStrings as t } from './strings';
import { loadPhoto, photoPixels, pngOf, type LoadedPhoto } from './usePhotos';

// PHOTO-03: the emptied version of each photo. Only how it is emptied is saved with the room; the
// picture itself is worked out again when it is needed, and kept while the room is open.

export interface Emptied {
  /** The whole emptied photo, dot for dot the size of `photoPixels`. */
  data: Uint8ClampedArray;
  /** What is kept of it, in dots, when a copy missed the edges. */
  trim: { x: number; y: number; w: number; h: number };
  isTrimmed: boolean;
  /** The photo and the emptied one, both trimmed, to compare on screen. */
  before: string; after: string;
}
export type Brought = { got: Emptying } | { got: null; why: 'cancelled' | 'unlike' | 'unreadable' };

const KEEP = 0.5;
/** Cuts a picture to what is kept of it. */
export function trimmed(from: HTMLCanvasElement, { x, y, w, h }: Emptied['trim']): HTMLCanvasElement {
  if (w === from.width && h === from.height) return from;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d')!.drawImage(from, -x, -y);
  return out;
}

/** Only the dots, which is all the worker needs. */
const dotsOf = async (photo: LoadedPhoto, longest?: number) => { const { w, h, data } = await photoPixels(photo, longest); return { w, h, data }; };

export function useEmptied(project: string, roomFolder: string, room: RoomFile | null, photos: Record<string, LoadedPhoto | null>) {
  const latest = useRef({ project, roomFolder, room, photos });
  latest.current = { project, roomFolder, room, photos };
  const [kept, setKept] = useState<Record<string, { key: string; it: Emptied }>>({});
  const all = useRef(kept);
  all.current = kept;
  const [busy, setBusy] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null), stopWaiting = useRef<() => void>(() => undefined);
  const forget = (e: { it: Emptied } | undefined) => { if (e) { URL.revokeObjectURL(e.it.before); URL.revokeObjectURL(e.it.after); } };
  const stop = () => { worker.current?.terminate(); worker.current = null; stopWaiting.current(); setBusy(null); };
  useEffect(() => () => { worker.current?.terminate(); stopWaiting.current(); Object.values(all.current).forEach(forget); }, []);

  const matchOf = (f: string): PhotoMatch | null => latest.current.room?.photos.find((p) => p.file === f)?.match ?? null;
  /** What an emptied photo depends on, so an older one is worked out again. */
  const keyOf = (how: Emptying, m: PhotoMatch) => {
    const r = latest.current.room!;
    return JSON.stringify(how.way === 'copy' ? how : [how, m.marks, m.frame, r.shape, r.ceilingMm, r.openings]);
  };
  const ask = (m: EmptyAsk) => new Promise<EmptyAnswer>((resolve, reject) => {
    const w = worker.current = new Worker(new URL('./emptyWorker.ts', import.meta.url), { type: 'module' });
    stopWaiting.current = () => reject(new Stopped());
    w.onmessage = (e: MessageEvent<EmptyAnswer>) => resolve(e.data);
    w.onerror = (e) => reject(new Error(e.message || 'the emptying stopped'));
    w.postMessage(m);
  }).finally(() => { worker.current?.terminate(); worker.current = null; });

  const keep = async (f: string, key: string, canvas: HTMLCanvasElement, data: Uint8ClampedArray, by: LineUp | null): Promise<Emptied> => {
    const [x0, y0, x1, y1] = by ? covered(by) : [0, 0, 1, 1], x = Math.round(x0 * canvas.width), y = Math.round(y0 * canvas.height);
    const trim = { x, y, w: Math.round(x1 * canvas.width) - x, h: Math.round(y1 * canvas.height) - y };
    const before = URL.createObjectURL(await pngOf(trimmed(canvas, trim)));
    canvas.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, canvas.width, canvas.height), 0, 0);
    const it: Emptied = { data, trim, isTrimmed: trim.w < canvas.width || trim.h < canvas.height, before, after: URL.createObjectURL(await pngOf(trimmed(canvas, trim))) };
    setKept((now) => { forget(now[f]); return { ...now, [f]: { key, it } }; });
    return it;
  };

  /** Empties the photo the way it says, unless that is done already. Null when it can't be done. */
  const make = async (f: string): Promise<Emptied | null> => {
    const m = matchOf(f), how = m?.empty, photo = latest.current.photos[f], { room: r } = latest.current;
    if (!m || !how || !photo || !r) return null;
    const key = keyOf(how, m), known = all.current[f];
    if (known?.key === key) return known.it;
    setBusy(f);
    try {
      const { canvas, ...full } = await photoPixels(photo);
      let answer: EmptyAnswer;
      if (how.way === 'clear') {
        const small = await dotsOf(photo, CLEAR_LONGEST), { shape, ceilingMm, openings } = r;
        answer = await ask({ do: 'clear', photo: full, small, strokes: how.strokes, room: { shape, ceilingMm, openings }, marks: m.marks, lens: photo.lens, frame: m.frame });
      } else {
        const copy = await loadPhoto(latest.current.project, latest.current.roomFolder, how.file);
        if (!copy) return null;
        const dots = await dotsOf(copy).finally(() => URL.revokeObjectURL(copy.url));
        answer = await ask({ do: 'copy', photo: full, copy: dots, by: how.by });
      }
      return answer.data ? await keep(f, key, canvas, answer.data, how.way === 'copy' ? how.by : null) : null;
    } finally { setBusy(null); }
  };

  /** PHOTO-03.3: asks for the emptied picture, copies it into the room and lines it up. */
  const bring = async (f: string): Promise<Brought> => {
    const photo = latest.current.photos[f], m = matchOf(f), [picked] = await window.plop.photos.pick('emptied');
    if (!picked || !photo || !m) return { got: null, why: 'cancelled' };
    setBusy(f);
    try {
      const { project: p, roomFolder: r } = latest.current, [saved] = await window.plop.rooms.importPhotos(p, r, [picked.path]);
      const copy = saved && await loadPhoto(p, r, saved.file);
      if (!copy) return { got: null, why: 'unreadable' };
      const { canvas, ...full } = await photoPixels(photo), dots = await dotsOf(copy).finally(() => URL.revokeObjectURL(copy.url));
      const answer = await ask({ do: 'copy', photo: full, copy: dots, by: null });
      if (!answer.data || !answer.by) return { got: null, why: 'unlike' };
      const by = answer.by.map((v) => Math.round(v * 1e5) / 1e5) as LineUp, [x0, y0, x1, y1] = covered(by);
      if ((x1 - x0) * (y1 - y0) < KEEP) return { got: null, why: 'unlike' };
      const got: Emptying = { way: 'copy', file: saved.file, by };
      await keep(f, keyOf(got, m), canvas, answer.data, by);
      return { got };
    } finally { setBusy(null); }
  };

  return {
    busy, stop, make, bring,
    /** The emptied photo, when it is ready and still right. */
    of: (f: string): Emptied | null => { const m = matchOf(f), k = kept[f]; return m?.empty && k && k.key === keyOf(m.empty, m) ? k.it : null; },
    /** PHOTO-03.3: the photo itself, to empty in another app. */
    savePhoto: async (f: string, n: number) => {
      const { project: p, photos: ps, room: r } = latest.current, photo = ps[f];
      if (!photo || !r) throw new Error('no photo');
      const { canvas } = await photoPixels(photo);
      await window.plop.rooms.saveBeforeAfter(p, t.fileName(r.name, n, t.toEmpty), new Uint8Array(await (await pngOf(canvas)).arrayBuffer()));
    },
  };
}
export type EmptiedState = ReturnType<typeof useEmptied>;
/** The person stopped it: nothing went wrong. */
export class Stopped extends Error {}
