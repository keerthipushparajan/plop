import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { checkPhoto, type Checked } from '../../../core/photo/check';
import { viewOf } from '../../../core/photo/match';
import { FINENESS, pictureSize } from '../../../core/reveal/view';
import type { PhotoMatch, RoomFile } from '../../../core/room/schema';
import { makePhotoPicture, type PhotoPictureJob } from '../../../view3d/reveal/makePhotoPicture';
import type { RevealSource } from '../../../view3d/reveal/revealFrom';
import { revealStrings } from '../reveal/strings';
import { CURTAIN_MS, pause, still, testSize } from '../reveal/useReveal';
import { beforeAfterStrings as t } from './strings';
import { Stopped, trimmed, useEmptied } from './useEmptied';
import { photoPixels, pngOf, usePhotos, type LoadedPhoto } from './usePhotos';

// PHOTO-01 and REND-03: the before and after of the room's photos. The marks are saved with the
// room; the pictures last until the room is left. Making one carries on while someone designs.

export interface PhotoShot { before: string; after: string; beforePng: Blob; afterPng: Blob; width: number; height: number; design: string }
export interface MakingPhoto { file: string; share: number }

interface Options {
  source: RefObject<RevealSource | null>;
  project: string;
  roomFolder: string;
  room: RoomFile | null;
  hour: number;
  /** The 3D view has to be there to make a picture from. */
  show3D: () => void;
  say: (text: string) => void;
  /** DECK-01.6: the deck is open, which needs the photos too. */
  deckOpen: boolean;
  onFinished: (n: number) => void;
}

export function useBeforeAfter(o: Options) {
  const latest = useRef(o);
  latest.current = o;
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const [making, setMaking] = useState<MakingPhoto | null>(null);
  const [shots, setShots] = useState<Record<string, PhotoShot>>({});
  /** The curtain, while a picture is waited for on screen. */
  const [shut, setShut] = useState(false);
  const job = useRef<PhotoPictureJob | null>(null), turn = useRef(0);
  const files = useMemo(() => o.room?.photos.map((p) => p.file) ?? [], [o.room?.photos]);
  const photos = usePhotos(o.project, o.roomFolder, files, open || o.deckOpen);
  const file = at && files.includes(at) ? at : files[0] ?? null;
  const emptied = useEmptied(o.project, o.roomFolder, o.room, photos);
  const looking = useRef<string | null>(null);
  looking.current = open ? file : null;

  const kept = useRef(shots);
  kept.current = shots;
  const forget = (s: PhotoShot | undefined) => { if (s) { URL.revokeObjectURL(s.before); URL.revokeObjectURL(s.after); } };
  useEffect(() => () => { turn.current += 1; job.current?.cancel(); Object.values(kept.current).forEach(forget); }, []);

  const matchOf = (f: string) => latest.current.room?.photos.find((p) => p.file === f)?.match ?? null;
  const checked = useCallback((f: string): Checked | null => {
    const { room } = latest.current, photo = photos[f], match = room?.photos.find((p) => p.file === f)?.match;
    return room && photo && match ? checkPhoto(room, match.marks, photo, photo.lens) : null;
  }, [photos]);

  /** What a picture shows, so an older one can say that the design has changed. */
  const designOf = (f: string) => {
    const { room, hour } = latest.current;
    if (!room) return '';
    const { shape, ceilingMm, openings, fixed, sockets, products, paint, finishes, curtains, wallAFacesDeg } = room;
    return JSON.stringify([shape, ceilingMm, openings, fixed, sockets, products, paint, finishes, curtains, wallAFacesDeg, hour, matchOf(f)]);
  };

  const make = async (f: string) => {
    const photo: LoadedPhoto | null | undefined = photos[f], match: PhotoMatch | null = matchOf(f), camera = checked(f)?.camera;
    if (making || !photo || !camera || !match) return;
    const mine = ++turn.current, design = designOf(f);
    setMaking({ file: f, share: 0 });
    setShut(true);
    latest.current.show3D();
    try {
      // PHOTO-03: the design goes into the emptied photo; the before stays the person's own.
      const empty = match.empty ? await emptied.make(f) : null;
      if (turn.current !== mine) return;
      if (match.empty && !empty) { setMaking(null); setShut(false); latest.current.say(t.cantEmpty); return; }
      const settings = await window.plop.getSettings();
      if (!still()) await pause(CURTAIN_MS);
      if (turn.current !== mine) return;
      const source = latest.current.source.current;
      if (!source) throw new Error('no 3d view');
      const fine = testSize() ?? FINENESS[settings.renderQuality], size = pictureSize(photo, fine.longest);
      const scenes = await source.photo(viewOf(camera, photo), latest.current.hour, size);
      const { canvas, ...pixels } = await photoPixels(photo);
      const cut = (c: HTMLCanvasElement) => (empty ? trimmed(c, empty.trim) : c), beforePng = await pngOf(cut(canvas));
      if (empty) pixels.data = empty.data;
      if (turn.current !== mine) return;
      let told = 0;
      job.current = makePhotoPicture(scenes, pixels, match.frame, { ...size, samples: fine.samples, onProgress: (share) => {
        if (share - told < 0.005 || turn.current !== mine) return;
        told = share;
        setMaking({ file: f, share });
      } });
      const picture = await job.current.done;
      if (!picture || turn.current !== mine) return;
      canvas.getContext('2d')!.putImageData(picture, 0, 0);
      const done = cut(canvas), afterPng = await pngOf(done);
      if (turn.current !== mine) return;
      setShots((all) => { forget(all[f]); return { ...all, [f]: { before: URL.createObjectURL(beforePng), after: URL.createObjectURL(afterPng), beforePng, afterPng, width: done.width, height: done.height, design } }; });
      setMaking(null);
      setShut(false);
      if (looking.current !== f) latest.current.onFinished((latest.current.room?.photos.findIndex((p) => p.file === f) ?? 0) + 1);
    } catch (e) {
      if (turn.current !== mine || e instanceof Stopped) return;
      console.error(e);
      setMaking(null);
      setShut(false);
      latest.current.say(revealStrings.failed);
    }
  };

  const save = async (f: string, together: boolean) => {
    const shot = shots[f], { room, project, say } = latest.current;
    if (!shot || !room) return;
    const n = files.indexOf(f) + 1, put = async (png: Blob, which: string) => window.plop.rooms.saveBeforeAfter(project, t.fileName(room.name, n, which), new Uint8Array(await png.arrayBuffer()));
    try {
      if (together) await put(await sideBySide(shot), t.sideBySide);
      else { await put(shot.beforePng, t.before); await put(shot.afterPng, t.after); }
      say(together ? t.savedOne : t.savedTwo);
    } catch { say(revealStrings.saveFailed); }
  };

  return {
    open, file, files, photos, emptied, shots, making, shut: shut && making?.file === file, checked,
    current: (f: string) => shots[f]?.design === designOf(f),
    show: (f?: string) => { if (f) setAt(f); setOpen(true); },
    close: () => setOpen(false),
    pick: (f: string) => setAt(f),
    make: (f: string) => void make(f),
    cancel: () => { turn.current += 1; job.current?.cancel(); emptied.stop(); setMaking(null); setShut(false); o.say(revealStrings.stopped); },
    /** Fixing the corners puts the old picture away. */
    drop: (f: string) => setShots((all) => { forget(all[f]); const rest = { ...all }; delete rest[f]; return rest; }),
    save: (f: string, together: boolean) => void save(f, together),
  };
}
export type BeforeAfterState = ReturnType<typeof useBeforeAfter>;

/** REND-03.3: both in one picture, with a thin line of paper between them. */
async function sideBySide(shot: PhotoShot): Promise<Blob> {
  const [a, b] = await Promise.all([createImageBitmap(shot.beforePng), createImageBitmap(shot.afterPng)]);
  const gap = Math.max(4, Math.round(a.width * 0.012)), canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = a.width * 2 + gap; canvas.height = a.height;
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(a, 0, 0); g.drawImage(b, a.width + gap, 0);
  a.close(); b.close();
  return pngOf(canvas);
}
