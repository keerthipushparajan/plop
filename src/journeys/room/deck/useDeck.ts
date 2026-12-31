import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { deckSteps, type DeckStep } from '../../../core/deck/steps';
import type { DeckRoom } from '../../../core/deck/describe';
import { designOf, emptyDesign, type DeckEdits, type OptionStory } from '../../../core/deck/story';
import { deckWords } from '../../../core/deck/words';
import { designProducts } from '../../../core/room/options';
import type { PlacedProduct, RoomDesign, RoomFile } from '../../../core/room/schema';
import type { PlanThing } from '../../../plan2d/storyPlan';
import { lookOnce } from '../../../view3d/productLook';
import type { OtherDesign, RevealSource } from '../../../view3d/reveal/revealFrom';
import type { BeforeAfterState } from '../beforeAfter/useBeforeAfter';
import { Stopped } from '../beforeAfter/useEmptied';
import type { useLibrary } from '../products/useLibrary';
import { pause } from '../reveal/useReveal';
import { makeDeckPicture, sketchOf, spotShape, type DeckPicture, type DeckSpot, type Doing } from './deckPictures';
import { planPng, stepPlan, token, wordmarkPng } from './deckPlan';
import { deckStrings as t } from './strings';

// DECK-01: the steps screen and the making of the deck. Making it carries on while someone
// designs; pictures are kept only in memory, so making it again after a change of words is quick.

export type DeckLook = 'photo' | 'realistic' | 'cartoon';
export interface MakingDeck { n: number; of: number; share: number; /** Laid over the steps, or a small pill while designing. */ inFront: boolean }

interface Options {
  open: boolean;
  setOpen: (open: boolean) => void;
  project: string;
  room: RoomFile | null;
  story: OptionStory | null;
  setDeck: (change: (deck: DeckEdits) => DeckEdits) => void;
  library: ReturnType<typeof useLibrary>;
  source: RefObject<RevealSource | null>;
  beforeAfter: BeforeAfterState;
  hour: number;
  deckRoom: DeckRoom | null;
  show3D: () => void;
  say: (text: string) => void;
}

const WAIT_MS = 15000;

export function useDeck(o: Options) {
  const latest = useRef(o);
  latest.current = o;
  const { open, room, story, library, beforeAfter, deckRoom } = o;
  const [look, setLook] = useState<DeckLook | null>(null);
  const [photoFile, setPhotoFile] = useState<string | null>(null);
  const [stand, setStand] = useState<{ view: ReturnType<RevealSource['view']>; pane: { width: number; height: number } } | null>(null);
  const [making, setMaking] = useState<MakingDeck | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [colours, setColours] = useState<Record<string, string>>({});
  /** Every picture made so far, sketches too, by what is in it. */
  const kept = useRef(new Map<string, DeckPicture>()), bare = useRef(new Map<string, Float32Array>());
  const [, redraw] = useState(0);
  const turn = useRef(0), job = useRef<Doing | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; const pictures = kept.current; return () => { alive.current = false; turn.current += 1; job.current?.cancel(); pictures.forEach((p) => URL.revokeObjectURL(p.url)); pictures.clear(); }; }, []);

  const steps: DeckStep[] = useMemo(() => (open && room && story && deckRoom ? deckSteps(deckRoom, story, room) : []), [open, room, story, deckRoom]);
  const used = steps.filter((s) => !s.off);

  // DECK-01.6: photos that are matched to the room can hold the pictures.
  const matched = (open ? room?.photos : undefined)?.filter((p) => p.match && p.match.step !== 'marking' && beforeAfter.photos[p.file] && beforeAfter.checked(p.file)).map((p) => p.file) ?? [];
  const file = photoFile && matched.includes(photoFile) ? photoFile : matched[0] ?? null;
  const wanted: DeckLook = look === 'photo' && !file ? 'realistic' : look ?? (file ? 'photo' : 'cartoon');
  const spotFor = (kind: DeckLook): DeckSpot | null => {
    if (kind !== 'photo') return stand && { kind, ...stand };
    const photo = file ? beforeAfter.photos[file] : null, camera = file ? beforeAfter.checked(file)?.camera : null, match = room?.photos.find((p) => p.file === file)?.match;
    return file && photo && camera && match ? { kind, photo, camera, match, emptied: beforeAfter.emptied.of(file) } : null;
  };
  const spot = open ? spotFor(wanted) : null;

  /** Everything a picture depends on. */
  const keyOf = (what: string, s: DeckSpot, r: RoomFile, d: RoomDesign, hour: number) => {
    const { byId } = latest.current.library, uses = designProducts(d);
    const from = s.kind === 'photo' ? [s.photo.url, s.match] : [s.view, s.pane];
    return JSON.stringify([what, from, hour, r.shape, r.ceilingMm, r.openings, r.fixed, r.wallAFacesDeg, d, [...uses.productIds, ...uses.finishIds, ...uses.curtainIds].map((id) => byId.get(id))]);
  };
  const other = (r: RoomFile, d: RoomDesign): OtherDesign => {
    const { finishes3D, curtains3D, shown } = latest.current.library;
    return { room: { ...r, ...d, finishLooks: finishes3D(d.finishes), curtainLooks: curtains3D(d.curtains) }, products: shown(d.products) };
  };
  const pictureOf = (d: RoomDesign): { picture: DeckPicture; real: boolean } | null => {
    if (!spot || !room) return null;
    const real = kept.current.get(keyOf(spot.kind, spot, room, d, o.hour)), sketch = real ?? kept.current.get(keyOf('sketch', spot, room, d, o.hour));
    return sketch ? { picture: sketch, real: !!real || spot.kind === 'cartoon' } : null;
  };

  // Photos of things that have left the room since are wanted too.
  const ids = useMemo(() => [...new Set([...steps.map((s) => s.after), ...(room ? [room] : [])].flatMap((d) => { const u = designProducts(d); return [...u.productIds, ...u.finishIds, ...u.curtainIds]; }))], [steps, room]);
  const { wantPictures, picturesReady, shown: shownOf } = library;
  useEffect(() => { if (open) wantPictures(ids.map((productId) => ({ productId }))); }, [open, ids, wantPictures]);
  const ready = picturesReady(ids);

  // Where the 3D view stands when the steps open is the spot for every picture.
  useEffect(() => {
    if (!open) return;
    let on = true;
    latest.current.show3D();
    void (async () => {
      const until = performance.now() + WAIT_MS;
      while (on && !latest.current.source.current && performance.now() < until) await pause(50);
      const source = latest.current.source.current;
      if (on && source && !latest.current.beforeAfter.open) setStand((s) => s ?? { view: source.view(), pane: source.pane() });
    })();
    return () => { on = false; };
  }, [open]);

  // Sketches, one after the other, for the list and the slide.
  const missing = open && ready && spot && room && !making ? [...steps.map((s) => s.after), designOf(room)].find((d) => !pictureOf(d)) : undefined;
  const drawing = useRef(false), failed = useRef(new Set<string>());
  const missingKey = missing && spot && room ? keyOf('sketch', spot, room, missing, o.hour) : null;
  useEffect(() => {
    const source = latest.current.source.current;
    if (!missingKey || !missing || !spot || !room || !source || drawing.current || failed.current.has(missingKey)) return;
    drawing.current = true;
    void sketchOf(source, spot, o.hour, other(room, missing)).then((p) => { if (alive.current) kept.current.set(missingKey, p); }, () => { failed.current.add(missingKey); }).finally(() => { drawing.current = false; if (alive.current) redraw((n) => n + 1); });
  });

  // The plan shows each thing in its own main colour.
  useEffect(() => {
    if (!open || !ready) return;
    let on = true;
    void Promise.all(shownOf(steps.flatMap((s) => s.after.products)).map(async (p) => [p.name + p.widthMm, (await lookOnce(p).catch(() => null))?.palette.main] as const)).then((got) => { if (on) setColours(Object.fromEntries(got.filter((g): g is [string, string] => !!g[1]))); });
    return () => { on = false; };
  }, [open, ready, steps, shownOf]);
  const thing = useCallback((p: PlacedProduct): PlanThing => {
    const f = latest.current.deckRoom!.look(p.productId);
    return { placed: p, footprint: f, colour: colours[f.name + f.widthMm] ?? token('--product-top') };
  }, [colours]);
  const planOf = (s: DeckStep) => (room ? stepPlan(room, s, thing) : null);

  /** The designs that need a picture: each used step, where a moved thing was, and the finished room. */
  const designs = (list: readonly DeckStep[], now: RoomDesign) => {
    const all = [emptyDesign(), ...list.flatMap((s) => (s.moved ? [s.before, s.after] : [s.after])), now];
    return all.filter((d, i) => all.findIndex((x) => JSON.stringify(x) === JSON.stringify(d)) === i);
  };
  const toMake = spot && room ? designs(used, designOf(room)).filter((d) => !kept.current.has(keyOf(spot.kind, spot, room, d, o.hour))).length : 0;

  const make = async () => {
    if (making || !spot || !room || !story) return;
    const mine = ++turn.current, list = used, now = designOf(room), hour = o.hour, words = story.deck.words, project = o.project;
    const on = () => turn.current === mine;
    setDone(null);
    setMaking({ n: 1, of: Math.max(1, toMake), share: 0, inFront: true });
    try {
      const { renderQuality } = await window.plop.getSettings();
      const until = performance.now() + WAIT_MS;
      while (!latest.current.library.picturesReady(ids) && performance.now() < until && on()) await pause(60);
      let from = spot;
      if (from.kind === 'photo' && from.match.empty && !from.emptied) {
        const emptied = await latest.current.beforeAfter.emptied.make(file!);
        if (!on()) return;
        if (!emptied) throw new Error('could not empty the photo');
        from = { ...from, emptied };
      }
      const all = designs(list, now), todo = all.filter((d) => !kept.current.has(keyOf(from.kind, from, room, d, hour)));
      for (const [i, design] of todo.entries()) {
        let told = 0;
        const tell = (share: number) => { if (on() && (share === 0 || share - told > 0.01)) { told = share; setMaking((m) => m && { ...m, n: i + 1, of: todo.length, share: (i + share) / todo.length }); } };
        tell(0);
        // Someone may be looking at only the plan meanwhile: the pictures need the 3D view.
        const wait = performance.now() + WAIT_MS;
        if (!latest.current.source.current) latest.current.show3D();
        while (on() && !latest.current.source.current && performance.now() < wait) await pause(60);
        const source = latest.current.source.current;
        if (!on()) return;
        if (!source) throw new Error('no 3d view');
        const picture = await makeDeckPicture({ source, spot: from, hour, design, other: other(room, design), quality: renderQuality, bare: bare.current, onProgress: tell, onJob: (j) => { if (on()) job.current = j; else j.cancel(); } });
        if (!picture || !on()) return;
        kept.current.set(keyOf(from.kind, from, room, design, hour), picture);
        redraw((n) => n + 1);
        // A breath between pictures keeps the room smooth to work in.
        await pause(30);
      }
      setMaking((m) => m && { ...m, n: 0, share: 1 });
      const pic = (d: RoomDesign) => { const { bytes, width, height } = kept.current.get(keyOf(from.kind, from, room, d, hour))!; return { bytes, width, height }; };
      const said = (id: 'cover' | 'end') => slideWords(room.name, words, id);
      const name = await window.plop.rooms.saveDeck(project, {
        room: room.name, wordmark: await wordmarkPng(), cover: { ...said('cover'), picture: pic(now) },
        steps: await Promise.all(list.map(async (s) => ({ title: s.title, line: s.line, picture: pic(s.after), plan: await planPng(stepPlan(room, s, thing)), was: s.moved ? pic(s.before) : null }))),
        end: { ...said('end'), before: pic(emptyDesign()), after: pic(now) },
      });
      if (!on()) return;
      setMaking(null);
      setDone(name);
    } catch (e) {
      if (!on() || e instanceof Stopped) return;
      console.error(e);
      setMaking(null);
      latest.current.say(t.failed);
    }
  };

  return {
    open, steps, used, making, done, look: wanted, spot, matched, photo: file, toMake, pictureOf, planOf, thing,
    shape: spot ? spotShape(spot) : { width: 3, height: 2 },
    notEmptied: spot?.kind === 'photo' && !spot.match.empty,
    canMake: !!spot && !making && used.length > 0,
    show: () => { setStand(null); setDone(null); o.setOpen(true); },
    close: () => o.setOpen(false),
    pickLook: setLook, pickPhoto: setPhotoFile,
    make: () => void make(),
    cancel: () => { turn.current += 1; job.current?.cancel(); beforeAfter.emptied.stop(); setMaking(null); o.say(t.stopped); },
    carryOn: () => { setMaking((m) => m && { ...m, inFront: false }); o.setOpen(false); },
    bringBack: () => { setMaking((m) => m && { ...m, inFront: true }); o.setOpen(true); },
    forgetDone: () => setDone(null),
    showFolder: () => void window.plop.projects.showDeliverables(o.project),
    setDeck: o.setDeck, words: (id: 'cover' | 'end') => slideWords(room?.name ?? '', story?.deck.words ?? {}, id),
  };
}
export type Deck = ReturnType<typeof useDeck>;

function slideWords(room: string, words: DeckEdits['words'], id: 'cover' | 'end') {
  const own = words[id];
  return id === 'cover' ? { title: own?.title ?? deckWords.coverTitle(room), line: own?.line ?? deckWords.coverLine } : { title: own?.title ?? deckWords.endTitle, line: own?.line ?? deckWords.endLine };
}
