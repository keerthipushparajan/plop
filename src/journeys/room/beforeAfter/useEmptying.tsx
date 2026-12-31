import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Emptying, PhotoMatch } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { Compare, type PlaySlide } from '../reveal/RevealStage';
import { revealStrings } from '../reveal/strings';
import { PaintStage } from './PaintStage';
import { beforeAfterStrings as t } from './strings';
import type { BeforeAfterState } from './useBeforeAfter';
import { Stopped, type Brought } from './useEmptied';

// PHOTO-03: the step "anything in the way?". Gives what to show in the middle and on the right.

type View = 'choose' | 'paint' | 'copy' | 'look';
const BIG = 0.13, SMALL = 0.047;
const viewFor = (empty: Emptying | null | undefined): View => (!empty ? 'choose' : empty.way === 'clear' ? 'paint' : 'look');

interface Options {
  state: BeforeAfterState;
  file: string | null;
  match: PhotoMatch | undefined;
  set: (change: Partial<PhotoMatch>, label?: string) => void;
  say: (text: string) => void;
}

export function useEmptying({ state, file, match, set, say }: Options): { stage: ReactNode; panel: ReactNode; shut: boolean } | null {
  const { emptied } = state, on = match?.step === 'clearing', empty = match?.empty ?? null;
  const [view, setView] = useState<View>('choose');
  const [small, setSmall] = useState(false), [rub, setRub] = useState(false);
  const [wrong, setWrong] = useState<Extract<Brought, { got: null }>['why'] | null>(null);
  const play: PlaySlide = useRef(null);
  const start = useRef(empty);
  start.current = empty;
  useEffect(() => { setView(viewFor(start.current)); setWrong(null); }, [file, on]);
  // Undo can take away what is being looked at.
  const way = empty?.way ?? null, seen: View = view === 'look' && !way ? 'choose' : view === 'paint' && way === 'copy' ? 'look' : view;
  const result = file ? emptied.of(file) : null, busy = !!file && emptied.busy === file;
  const work = async (what: () => Promise<unknown>) => {
    try { await what(); } catch (e) { if (!(e instanceof Stopped)) { console.error(e); say(t.cantEmpty); } }
  };
  // A copy lined up before, or one brought back by undo, is laid over the photo again.
  const missing = on && seen === 'look' && way === 'copy' && !result && !!file && !!state.photos[file];
  const make = useRef(emptied.make);
  make.current = emptied.make;
  useEffect(() => { if (missing) void work(async () => { if (!(await make.current(file!))) { say(t.cantEmpty); setView('copy'); } }); }, [missing, file]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on || !file) return null;

  const photo = state.photos[file], n = state.files.indexOf(file) + 1, strokes = empty?.way === 'clear' ? empty.strokes : [];
  const paint = (next: typeof strokes) => set({ empty: next.length ? { way: 'clear', strokes: next } : null }, t.paintLabel);
  const clearIt = () => work(async () => { if (await emptied.make(file)) setView('look'); else say(t.cantEmpty); });
  const choose = () => work(async () => {
    setWrong(null);
    const { got, ...no } = await emptied.bring(file);
    if (got) { set({ empty: got }, t.emptyLabel); setView('look'); } else if ('why' in no && no.why !== 'cancelled') setWrong(no.why);
  });
  const toPaint = () => { if (empty?.way === 'copy') set({ empty: null }, t.emptyLabel); setView('paint'); };
  const quiet = (label: string, press: () => void) => <Button variant="quiet" onClick={press}>{label}</Button>;

  let panel: ReactNode, stage: ReactNode = null;
  if (busy || (missing && !result)) {
    panel = <><h2 role="status">{seen === 'paint' ? t.clearing : t.liningUp}</h2><p>{t.fewSeconds}</p>{busy && <Button onClick={() => { emptied.stop(); if (seen === 'look') setView('copy'); }}>{t.stop}</Button>}</>;
  } else if (seen === 'choose') {
    panel = (<>
      <h2>{t.wayTitle}</h2><p>{t.wayNote}</p>
      <button type="button" className="before-after__way" onClick={toPaint}><b>{t.clearHere}</b><small>{t.clearHereNote}</small></button>
      <button type="button" className="before-after__way" onClick={() => setView('copy')}><b>{t.useCopy}</b><small>{t.useCopyNote}</small></button>
      {quiet(t.nothing, () => set({ step: 'ready', empty: null }))}
    </>);
  } else if (seen === 'paint') {
    const size = small ? SMALL : BIG;
    if (photo) stage = <PaintStage key={file} photo={photo} strokes={strokes} size={size} rub={rub} onStroke={(s) => { if (!s.rub || strokes.length) paint([...strokes, s]); }} />;
    panel = (<>
      <h2>{t.paintTitle}</h2><p>{t.paintNote}</p>
      <div className="before-after__row" role="group">
        <Button compact aria-pressed={!small} onClick={() => setSmall(false)}>{t.bigBrush}</Button>
        <Button compact aria-pressed={small} onClick={() => setSmall(true)}>{t.smallBrush}</Button>
        <Button compact aria-pressed={rub} onClick={() => setRub(!rub)}>{t.rubOut}</Button>
        <Button compact disabled={!strokes.length} onClick={() => paint(strokes.slice(0, -1))}>{t.undo}</Button>
      </div>
      <Button variant="main" disabled={!strokes.some((s) => !s.rub)} onClick={() => void clearIt()}>{t.clearIt}</Button>
      {quiet(t.goBack, () => setView('choose'))}
    </>);
  } else if (seen === 'copy') {
    panel = (<>
      <h2>{t.copyTitle}</h2>
      <ol className="before-after__steps">
        <li><b aria-hidden="true">1</b><div>{t.copyStepOne}<div className="before-after__row">
          <Button compact onClick={() => { emptied.savePhoto(file, n).then(() => say(t.photoSaved), () => say(revealStrings.saveFailed)); }}>{t.savePhoto}</Button>
          <Button compact onClick={() => { window.plop.copyText(t.wordsToAsk).then(() => say(t.wordsCopied), () => undefined); }}>{t.copyWords}</Button>
        </div></div></li>
        <li><b aria-hidden="true">2</b><div>{t.copyStepTwo}<div className="before-after__row"><Button variant="main" compact onClick={() => void choose()}>{t.chooseCopy}</Button></div></div></li>
      </ol>
      {wrong && <div className="before-after__say is-wrong" role="alert">{wrong === 'unreadable' ? t.unreadable : <><strong>{t.unlikeTitle}</strong>{t.unlikeNote}</>}</div>}
      {quiet(t.goBack, () => setView('choose'))}
      <small>{t.offline}</small>
    </>);
  } else {
    const copied = way === 'copy';
    if (result) stage = <Compare key={result.after} shot={{ before: result.before, after: result.after, width: result.trim.w, height: result.trim.h }} play={play} words={{ before: t.yourPhoto, after: t.emptiedPhoto, beforeAlt: t.beforeAlt, afterAlt: t.emptiedAlt, slider: t.compareEmptied }} />;
    panel = copied ? (<>
      <h2>{t.fitsTitle}</h2><p>{t.fitsNote}</p>
      {result?.isTrimmed && <div className="before-after__say"><strong>{t.trimmedTitle}</strong>{t.trimmedNote}</div>}
      <p>{t.checkCopy}</p>
      <Button variant="main" onClick={() => set({ step: 'ready' })}>{t.looksRight}</Button>
      <Button onClick={() => setView('copy')}>{t.anotherCopy}</Button>
      {quiet(t.startAgain, () => { set({ empty: null }, t.emptyLabel); setView('choose'); })}
    </>) : (<>
      <h2>{t.clearedTitle}</h2><p>{t.clearedNote}</p>
      <Button variant="main" onClick={() => set({ step: 'ready' })}>{t.looksRight}</Button>
      <Button onClick={() => setView('paint')}>{t.paintMore}</Button>
      <Button onClick={() => setView('copy')}>{t.copyInstead}</Button>
      {quiet(t.startAgain, () => { set({ empty: null }, t.emptyLabel); setView('choose'); })}
    </>);
    // Undone while looking at it: back to the paint, to clear it again.
    if (!result && !copied) panel = <><h2>{t.paintTitle}</h2><Button variant="main" onClick={() => void clearIt()}>{t.clearIt}</Button><Button onClick={() => setView('paint')}>{t.paintMore}</Button></>;
  }
  return { stage, panel, shut: busy };
}
