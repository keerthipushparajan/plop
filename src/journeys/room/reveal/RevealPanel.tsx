import type { Side } from '../../../core/reveal/view';
import { timeName } from '../../../core/room/light';
import { Button } from '../../../ui/components/Button';
import { lightStrings } from '../lights/strings';
import type { PlaySlide } from './RevealStage';
import { revealStrings as t } from './strings';
import { otherTime, type Reveal, type Shot } from './useReveal';

// REND-04.7, 04.9 and 04.11: what can be done with the finished picture.
export function RevealPanel({ reveal, shot, play }: { reveal: Reveal; shot: Shot; play: PlaySlide }) {
  return (
    <div className="reveal-panel" data-testid="reveal-panel">
      <h2>{t.title}</h2>
      <p>{t.intro}</p>
      <Button variant="main" onClick={() => play.current?.()}><svg viewBox="0 0 24 24" aria-hidden="true" className="reveal-panel__play"><path d="M8 5l11 7-11 7z" /></svg>{t.play}</Button>
      <Button onClick={() => void reveal.save()}>{t.save}</Button>
      <div className="reveal-panel__sides" role="group" aria-label={t.lookFrom}>
        {(['inside', 'outside'] satisfies Side[]).map((side) => (
          <button key={side} type="button" aria-pressed={shot.side === side} disabled={!!reveal.making} onClick={() => reveal.look(side)}>{t.sides[side]}</button>
        ))}
      </div>
      <Button disabled={!!reveal.making} onClick={reveal.again}>{t.again(lightStrings.times[timeName(otherTime(shot.hour))])}</Button>
      <Button onClick={reveal.back}>{t.back}</Button>
      <small>{t.limits}</small>
    </div>
  );
}
