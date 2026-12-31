import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { FINENESS, pictureSize, type RevealView, type Side } from '../../../core/reveal/view';
import { timeName } from '../../../core/room/light';
import { makePicture, type PictureJob } from '../../../view3d/reveal/makePicture';
import type { RevealSource } from '../../../view3d/reveal/revealFrom';
import { revealStrings as t } from './strings';

// REND-04: the reveal from the press of the button to the finished picture. The room stays fully
// usable meanwhile; nothing here changes the room.

export interface Shot { side: Side; hour: number; before: string; after: string; png: Blob; width: number; height: number }
interface Making { side: Side; hour: number; share: number; carryingOn: boolean; ready: boolean }

/** How long the curtain takes to close (--reveal-curtain in the tokens), and a moment more. */
export const CURTAIN_MS = 950;
const NIGHT_HOUR = 22, MIDDAY_HOUR = 13;
export const otherTime = (hour: number) => (timeName(hour) === 'night' ? MIDDAY_HOUR : NIGHT_HOUR);
export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Journey tests ask for a tiny, quick picture; the app never sets this. */
export const testSize = () => (window as { plopTestReveal?: { longest: number; samples: number } }).plopTestReveal;

export function useReveal(o: { source: RefObject<RevealSource | null>; project: string; roomName: string; hour: number; show3D: () => void; say: (text: string) => void }) {
  const latest = useRef(o);
  latest.current = o;
  const [making, setMaking] = useState<Making | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [shown, setShown] = useState<Shot | null>(null);
  const [shut, setShut] = useState(false);
  const [popping, setPopping] = useState(false);
  const job = useRef<PictureJob | null>(null);
  /** Goes up whenever a picture is started or stopped, so an older one never shows by surprise. */
  const turn = useRef(0);
  const views = useRef<Partial<Record<Side, RevealView>>>({});

  /** The finished picture that waits for "show me", while someone carries on designing. */
  const waiting = useRef<Shot | null>(null);
  const carrying = useRef(false);
  carrying.current = making?.carryingOn ?? false;

  const forget = useCallback((list: readonly Shot[]) => list.forEach((s) => URL.revokeObjectURL(s.after)), []);
  const kept = useRef(shots);
  kept.current = shots;
  useEffect(() => () => { turn.current += 1; job.current?.cancel(); forget(kept.current); }, [forget]);

  const open = async (shot: Shot, mine: number) => {
    setShut(true);
    if (!still()) await pause(CURTAIN_MS);
    if (turn.current !== mine) return;
    latest.current.show3D();
    setMaking(null);
    setShown(shot);
    setShut(false);
    setPopping(true);
    await pause(CURTAIN_MS);
    setPopping(false);
  };

  const make = async (side: Side, hour: number) => {
    const source = latest.current.source.current, view = views.current[side];
    if (!source || !view) return;
    const mine = ++turn.current;
    setMaking({ side, hour, share: 0, carryingOn: false, ready: false });
    setShut(true);
    try {
      const settings = await window.plop.getSettings();
      if (!still()) await pause(CURTAIN_MS);
      if (turn.current !== mine) return;
      const fine = testSize() ?? FINENESS[settings.renderQuality];
      const size = pictureSize(source.pane(), fine.longest);
      const { before, scene, mood } = await source.prepare(view, hour, size);
      if (turn.current !== mine) return;
      let told = 0;
      job.current = makePicture(scene, { ...size, samples: fine.samples, mood, onProgress: (share) => {
        if (share - told < 0.005 || turn.current !== mine) return;
        told = share;
        setMaking((m) => m && { ...m, share });
      } });
      const picture = await job.current.done;
      if (!picture || turn.current !== mine) return;
      const canvas = document.createElement('canvas');
      canvas.width = size.width; canvas.height = size.height;
      canvas.getContext('2d')!.putImageData(picture, 0, 0);
      const png = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
      if (turn.current !== mine) return;
      const shot: Shot = { side, hour, before, after: URL.createObjectURL(png), png, ...size };
      setShots((all) => [...all, shot]);
      waiting.current = shot;
      // Someone carrying on designing is never interrupted: the pill waits for "show me".
      if (carrying.current) setMaking((m) => m && { ...m, share: 1, ready: true });
      else void open(shot, mine);
    } catch (e) {
      if (turn.current !== mine) return;
      console.error(e);
      setMaking(null);
      setShut(false);
      latest.current.say(t.failed);
    }
  };
  const goTo = (side: Side, hour: number) => {
    const made = shots.find((s) => s.side === side && s.hour === hour);
    if (made) { setShown(made); return; }
    if (!views.current[side]) {
      const source = latest.current.source.current, from = views.current[side === 'inside' ? 'outside' : 'inside'];
      if (!source || !from) return;
      views.current[side] = source.other(from);
    }
    void make(side, hour);
  };

  const back = useCallback(() => setShown(null), []);

  return {
    making, shown, shut, popping,
    /** The button: a fresh reveal of the view on screen, now. */
    start: () => {
      const source = o.source.current;
      if (!source || making) return;
      setShown(null);
      forget(shots);
      setShots([]);
      const view = source.view(), side = source.side(view);
      views.current = { [side]: view };
      void make(side, o.hour);
    },
    carryOn: () => { setShut(false); setMaking((m) => m && { ...m, carryingOn: true }); },
    cancel: () => {
      turn.current += 1;
      job.current?.cancel();
      setMaking(null);
      setShut(false);
      o.say(t.stopped);
    },
    showMe: () => { if (waiting.current) void open(waiting.current, turn.current); },
    look: (side: Side) => { if (shown) goTo(side, shown.hour); },
    again: () => { if (shown) goTo(shown.side, otherTime(shown.hour)); },
    back,
    save: async () => {
      if (!shown) return;
      try {
        const file = await window.plop.rooms.saveRender(o.project, t.fileName(o.roomName, shown.side, timeName(shown.hour)), new Uint8Array(await shown.png.arrayBuffer()));
        o.say(t.saved(file));
      } catch {
        o.say(t.saveFailed);
      }
    },
  };
}
export type Reveal = ReturnType<typeof useReveal>;
