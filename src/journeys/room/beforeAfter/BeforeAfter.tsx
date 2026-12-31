import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FEWEST_MARKS } from '../../../core/photo/match';
import { guessFrame, takenFromOutside, type Frame } from '../../../core/photo/frame';
import { ENOUGH_MARKS, roomLines, spotsFor, type Spot } from '../../../core/photo/spots';
import { wallLetter, walls } from '../../../core/room/geometry';
import type { PhotoMatch, RoomFile } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { Icon } from '../../../ui/components/Icon';
import { RevealBar, Compare, RevealWord, type PlaySlide } from '../reveal/RevealStage';
import { revealStrings } from '../reveal/strings';
import { PhotoStage } from './PhotoStage';
import { PlanSketch, SpotSketch } from './RoomSketch';
import { beforeAfterStrings as t } from './strings';
import type { BeforeAfterState } from './useBeforeAfter';
import { useEmptying } from './useEmptying';
import './beforeAfter.css';

interface Props {
  state: BeforeAfterState;
  room: RoomFile;
  openingName: (id: string) => string;
  length: (mm: number) => string;
  /** Changes one photo's marks; one undo step. */
  onMatch: (file: string, match: PhotoMatch | undefined, label: string) => void;
  onCeiling: (mm: number, label: string) => void;
  onOpeningHeight: (id: string, mm: number, label: string) => void;
  say: (text: string) => void;
}

const fresh = (facing: number): PhotoMatch => ({ facing, marks: [], skipped: [], step: 'marking', frame: null, empty: null });

// PHOTO-01 and REND-03: every photo of the room on the left, the chosen one in the middle, and
// what to do next on the right, laid over the room.
export function BeforeAfter({ state, room, openingName, length, onMatch, onCeiling, onOpeningHeight, say }: Props) {
  const play: PlaySlide = useRef(null);
  const root = useRef<HTMLDivElement>(null);
  const [allSeen, setAllSeen] = useState(false);
  const { file, photos, shots, making, close } = state;
  useEffect(() => { root.current?.focus(); }, []);
  useEffect(() => { setAllSeen(false); }, [file]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
  const match = room.photos.find((p) => p.file === file)?.match;
  const set = (change: Partial<PhotoMatch>, label: string = t.photoLabel) => { if (file) onMatch(file, { ...(match ?? fresh(0)), ...change }, label); };
  const emptying = useEmptying({ state, file, match, set, say });
  if (!file) return null;

  const photo = photos[file], shot = shots[file];
  const spots = match ? spotsFor(room, match.facing) : [];
  const nameOf = (s: Spot) => { const n = s.name; return n.what === 'corner' ? t.corner(n.side, n.up) : n.what === 'nearEnd' ? t.nearEnd(n.side) : t.opening(openingName(n.openingId), n.edge, n.up); };
  const spotName = (id: string) => { const s = spots.find((x) => x.id === id); return s ? nameOf(s) : ''; };
  const marks = match?.marks.filter((m) => spots.some((s) => s.id === m.spot)) ?? [];
  const checked = match && photo ? state.checked(file) : null, trouble = checked?.trouble ?? null;
  const next = match?.step === 'marking' && marks.length < ENOUGH_MARKS && !(allSeen && marks.length >= FEWEST_MARKS) ? spots.find((s) => !match.marks.some((m) => m.spot === s.id) && !match.skipped.includes(s.id)) ?? null : null;
  const n = state.files.indexOf(file) + 1;

  const statusOf = (f: string) => {
    if (making?.file === f) return t.status.making;
    if (shots[f]) return state.current(f) ? t.status.done : t.status.old;
    const m = room.photos.find((p) => p.file === f)?.match;
    return t.status[!m ? 'new' : m.step];
  };
  const mark = (spot: string, x: number, y: number) => match && set({ marks: [...match.marks.filter((m) => m.spot !== spot), { spot, x, y }], skipped: match.skipped.filter((s) => s !== spot) }, t.markLabel);
  const accept = () => {
    if (!checked || !photo) return;
    const outside = takenFromOutside(room, checked.camera);
    set(outside ? { step: 'framing', frame: match?.frame ?? tidy(guessFrame(room, checked.camera, photo)) } : { step: 'clearing', frame: null });
  };

  let panel: ReactNode;
  if (photo === undefined) panel = <p>{t.loading}</p>;
  else if (photo === null) panel = <p>{t.cantOpen}</p>;
  else if (making?.file === file) panel = null;
  else if (shot) {
    const left = state.files.findIndex((f) => !shots[f]);
    panel = (<>
      <h2>{t.doneTitle}</h2><p>{t.doneNote}</p>
      {!state.current(file) && <div className="before-after__say is-wrong">{t.oldNote}<Button compact disabled={!!making} onClick={() => state.make(file)}>{revealStrings.button}</Button></div>}
      <Button variant="main" onClick={() => play.current?.()}><svg viewBox="0 0 24 24" aria-hidden="true" className="reveal-panel__play"><path d="M8 5l11 7-11 7z" /></svg>{revealStrings.play}</Button>
      <Button onClick={() => state.save(file, false)}>{t.save}</Button>
      <Button onClick={() => state.save(file, true)}>{t.saveSide}</Button>
      {left >= 0 && <Button onClick={() => state.pick(state.files[left]!)}>{t.next(left + 1)}</Button>}
      <Button variant="quiet" onClick={() => { state.drop(file); set({ step: 'marking' }); }}>{t.fixCorners}</Button>
      <small>{t.limits}</small>
    </>);
  } else if (!match) {
    panel = (<>
      <h2>{t.facingTitle}</h2><p>{t.facingNote}</p>
      <PlanSketch room={room} on={null} onPick={(w) => onMatch(file, fresh(w), t.photoLabel)} />
      <div className="before-after__row">{walls(room.shape).map((w) => <Button key={w.index} onClick={() => onMatch(file, fresh(w.index), t.photoLabel)}>{t.wall(wallLetter(w.index))}</Button>)}</div>
    </>);
  } else if (match.step === 'marking') {
    const skipped = spots.filter((s) => match.skipped.includes(s.id) && !marks.some((m) => m.spot === s.id));
    const typed = trouble?.kind === 'height' ? (trouble.of === 'ceiling' ? room.ceilingMm : room.openings.find((o) => o.id === trouble.of)?.heightMm ?? 0) : 0;
    const what = trouble?.kind === 'height' ? (trouble.of === 'ceiling' ? t.ceiling : openingName(trouble.of)) : '';
    // Rounded to the nearest centimetre: a photo can't tell more.
    const looks = trouble?.kind === 'height' ? Math.round(trouble.mm / 10) * 10 : 0;
    panel = (<>
      <h2>{next ? t.markTitle : t.markedTitle}</h2>
      {next && <><p>{t.markNote}<strong>{nameOf(next)}</strong></p><SpotSketch room={room} facing={match.facing} spot={next.id} name={nameOf(next)} />
        <div className="before-after__row">
          <Button compact onClick={() => { if (spots.length - skipped.length - 1 < FEWEST_MARKS) say(t.needFour); else set({ skipped: [...match.skipped, next.id] }, t.markLabel); }}>{t.skip}</Button>
          {marks.length >= FEWEST_MARKS && <Button compact onClick={() => setAllSeen(true)}>{t.thatsAll}</Button>}
        </div></>}
      <ol className="before-after__spots">{spots.filter((s) => s === next || marks.some((m) => m.spot === s.id)).map((s) => <li key={s.id} className={s === next ? 'is-next' : ''}><b aria-hidden="true">{s === next ? '' : '✓'}</b>{nameOf(s)}</li>)}</ol>
      {!next && (trouble?.kind === 'height' ? (
        <div className="before-after__say is-wrong"><strong>{t.heightTitle(what)}</strong>{t.heightNote(length(typed), length(looks))}
          <div className="before-after__row">
            <Button compact onClick={() => { if (trouble.of === 'ceiling') onCeiling(looks, t.heightLabel(what)); else onOpeningHeight(trouble.of, looks, t.heightLabel(what)); say(t.heightChanged(what, length(looks))); }}>{t.use(length(looks))}</Button>
            <Button compact onClick={() => set({ marks: match.marks.filter((m) => !trouble.spots.includes(m.spot)), skipped: [...match.skipped, ...trouble.spots] })}>{t.keep(length(typed))}</Button>
          </div></div>
      ) : trouble ? (
        <div className="before-after__say is-wrong"><strong>{t.dotTitle}</strong>{t.dotNote(spotName(trouble.spots[0]!))}</div>
      ) : checked && <div className="before-after__say"><strong>{t.spotOn}</strong>{t.spotOnNote}</div>)}
      {!next && <div className="before-after__row">
        <Button variant="main" disabled={!checked || trouble?.kind === 'height'} onClick={accept}>{trouble?.kind === 'mark' ? t.useAnyway : t.looksRight}</Button>
        {skipped.length > 0 && marks.length < ENOUGH_MARKS && <Button onClick={() => { setAllSeen(false); set({ skipped: [] }, t.markLabel); }}>{t.askAgain}</Button>}
      </div>}
      <div className="before-after__row"><Button variant="quiet" compact onClick={() => { setAllSeen(false); set({ marks: [], skipped: [] }); }}>{t.startAgain}</Button><Button variant="quiet" compact onClick={() => { setAllSeen(false); onMatch(file, undefined, t.photoLabel); }}>{t.otherWall}</Button></div>
      <small>{t.once}</small>
    </>);
  } else if (match.step === 'framing') {
    panel = (<>
      <h2>{t.frameTitle}</h2><p>{t.frameNote}</p><p>{t.frameHelp}</p>
      <div className="before-after__row"><Button variant="main" onClick={() => set({ step: 'clearing' })}>{t.looksRight}</Button><Button onClick={() => set({ step: 'marking' })}>{t.goBack}</Button></div>
    </>);
  } else if (emptying) panel = emptying.panel;
  else {
    panel = (<>
      <h2>{t.readyTitle}</h2><p>{t.readyNote}</p>
      <button type="button" className="reveal-button" aria-label={revealStrings.button} disabled={!!making || !checked} onClick={() => state.make(file)}><RevealWord /></button>
      {making && <p>{t.busy}</p>}
      <p>{match.empty ? t.readyEmptied : t.readyKeeps}</p>
      <Button onClick={() => set({ step: 'clearing' })}>{match.empty ? t.changeCleared : t.clearOut}</Button>
      <Button variant="quiet" onClick={() => set({ step: 'marking' })}>{t.fixCorners}</Button>
    </>);
  }

  return (
    <div className="before-after" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.title} data-testid="before-after">
      <header><Button icon={<Icon name="back" />} onClick={close}>{t.back}</Button><h1>{t.title}</h1></header>
      <nav aria-label={t.list}>
        <h2>{t.list}</h2>
        {state.files.map((f, i) => (
          <button key={f} type="button" className="before-after__photo" aria-pressed={f === file} onClick={() => state.pick(f)}>
            {photos[f] ? <img src={photos[f].url} alt="" /> : <i />}<b>{t.photo(i + 1)}</b><small>{statusOf(f)}</small>
          </button>
        ))}
      </nav>
      <main>
        {photo && (emptying?.stage && !shot ? emptying.stage : shot && making?.file !== file
          ? <Compare key={shot.after} shot={shot} play={play} words={{ before: t.before, after: t.after, beforeAlt: t.beforeAlt, afterAlt: t.afterAlt, slider: t.slider }} />
          : <PhotoStage key={file} photo={photo} asking={next?.id ?? null} marks={match?.step === 'marking' ? marks : []} wrong={next ? [] : trouble?.spots ?? []} nameOf={spotName} camera={match?.step === 'marking' ? checked?.camera ?? null : null} lines={roomLines(room)} onMark={mark}
              frame={match?.step === 'framing' ? (match.frame as Frame | null) : null} onFrame={(frame) => set({ frame })} />)}
        <div className={`reveal-stage${state.shut || (emptying?.shut && !shot) ? ' is-shut is-over' : ''}`}>
          <div className="reveal-curtain reveal-curtain--left" aria-hidden="true" /><div className="reveal-curtain reveal-curtain--right" aria-hidden="true" />
          {state.shut && making && (
            <div className="reveal-wait" role="group" aria-label={t.photo(n)}>
              <h3 role="status">{revealStrings.busy[Math.min(revealStrings.busy.length - 1, Math.floor(making.share * revealStrings.busy.length))]}</h3>
              <p>{t.wait}</p>
              <RevealBar share={making.share} />
              <div className="reveal-wait__buttons"><Button onClick={close}>{t.carryOn}</Button><Button onClick={state.cancel}>{revealStrings.cancel}</Button></div>
            </div>
          )}
        </div>
      </main>
      <aside aria-live="polite" data-testid="before-after-panel">{panel}</aside>
    </div>
  );
}

const tidy = (frame: Frame): Frame => frame.map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
