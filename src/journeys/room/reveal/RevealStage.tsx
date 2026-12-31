import { useEffect, useRef, type MutableRefObject } from 'react';
import { Button } from '../../../ui/components/Button';
import { revealStrings as t } from './strings';
import type { Reveal, Shot } from './useReveal';
import './reveal.css';

/** REND-04.11: plays the line from the design to the picture. */
export type PlaySlide = MutableRefObject<(() => void) | null>;

const PLAY_MS = 2600, PEEK_MS = 700, PEEK_AT = 35;

/** REND-04.5: the button above the 3D view on the right, lettered like the plop. logo. */
export function RevealButton({ reveal }: { reveal: Reveal }) {
  return (
    <button type="button" className="reveal-button" aria-label={t.button} disabled={!!reveal.making || !!reveal.shown} onClick={reveal.start}>
      <RevealWord />
    </button>
  );
}

/** The button's word, with its "!" apart so that it can hop. */
export const RevealWord = () => <>{t.button.slice(0, -1)}<i>{t.button.slice(-1)}</i></>;

export function RevealBar({ share }: { share: number }) {
  return (
    <div className="reveal-bar" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
      <i style={{ width: `${share * 100}%` }} />
    </div>
  );
}

// REND-04.6: the curtain, the wait and the finished picture, laid over the room's views.
export function RevealStage({ reveal, play }: { reveal: Reveal; play: PlaySlide }) {
  const { making, shown, shut, popping } = reveal;
  return (
    <div className={`reveal-stage${shut ? ' is-shut' : ''}${popping ? ' is-popping' : ''}${shut || shown || (making && !making.carryingOn) ? ' is-over' : ''}`} data-testid="reveal-stage">
      {shown && <Compare key={shown.after} shot={shown} play={play} />}
      <div className="reveal-curtain reveal-curtain--left" aria-hidden="true" />
      <div className="reveal-curtain reveal-curtain--right" aria-hidden="true" />
      <div className="reveal-ring" aria-hidden="true" />
      {making && !making.carryingOn && shut && (
        <div className="reveal-wait" role="group" aria-label={t.making}>
          <h3 role="status">{t.busy[Math.min(t.busy.length - 1, Math.floor(making.share * t.busy.length))]}</h3>
          <p>{t.wait}</p>
          <RevealBar share={making.share} />
          <div className="reveal-wait__buttons"><Button onClick={reveal.carryOn}>{t.carryOn}</Button><Button onClick={reveal.cancel}>{t.cancel}</Button></div>
        </div>
      )}
      {making?.carryingOn && !shut && (
        <div className="reveal-pill">
          <span role="status">{making.ready ? t.ready : t.making}</span>
          {making.ready ? <Button variant="main" compact onClick={reveal.showMe}>{t.showMe}</Button> : <><RevealBar share={making.share} /><Button compact onClick={reveal.cancel}>{t.cancel}</Button></>}
        </div>
      )}
    </div>
  );
}

// REND-04.7: the cartoon and the picture, with a line to drag across. The line moves without
// going through React, so it stays smooth.
export function Compare({ shot, play, words = t }: { shot: Pick<Shot, 'before' | 'after' | 'width' | 'height'>; play: PlaySlide; words?: Pick<typeof t, 'before' | 'after' | 'beforeAlt' | 'afterAlt' | 'slider'> }) {
  const box = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const frame = useRef(0);
  const put = (at: number) => {
    box.current?.style.setProperty('--cut', `${at}%`);
    if (slider.current) slider.current.value = String(at);
  };
  const stop = () => cancelAnimationFrame(frame.current);
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const glide = (from: number, to: number, ms: number, wait = 0) => {
      stop();
      const start = performance.now() + wait;
      const step = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - start) / ms));
        // With less motion asked for, the design shows for a moment and then the picture.
        put(still ? (k < 1 ? from : to) : from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
        if (k < 1) frame.current = requestAnimationFrame(step);
      };
      put(from);
      frame.current = requestAnimationFrame(step);
    };
    play.current = () => glide(100, 0, still ? PLAY_MS / 2 : PLAY_MS, still ? 0 : 250);
    slider.current?.focus({ preventScroll: true });
    // The whole picture first, then the line peeks in so it is clear it can be dragged.
    glide(0, PEEK_AT, PEEK_MS, 1300);
    return () => { stop(); play.current = null; };
  }, [play]);
  return (
    <div className="reveal-compare">
      <div className="reveal-compare__box" ref={box} style={{ aspectRatio: `${shot.width} / ${shot.height}`, ['--shape' as string]: shot.width / shot.height }} data-testid="reveal-compare">
        <img src={shot.before} alt={words.beforeAlt} />
        <img src={shot.after} alt={words.afterAlt} className="reveal-compare__after" />
        <input ref={slider} type="range" min={0} max={100} step="any" defaultValue={0} aria-label={words.slider} onPointerDown={stop} onKeyDown={stop} onChange={(e) => { stop(); put(Number(e.target.value)); }} />
        <div className="reveal-compare__line" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></div>
        <span className="reveal-compare__tag reveal-compare__tag--left">{words.before}</span>
        <span className="reveal-compare__tag reveal-compare__tag--right">{words.after}</span>
      </div>
    </div>
  );
}
