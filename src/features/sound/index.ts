import { createSoundPlayer, type AudioLike } from './player';
import type { SoundName } from './recipes';

export type { SoundName } from './recipes';
export const soundFeature = { id: 'APP-10', name: 'Sound effects' } as const;

let soundsOn = true;
/** Called whenever settings load or change (APP-10.2). */
export function setSoundsOn(on: boolean): void {
  soundsOn = on;
}

export const playSound = createSoundPlayer(
  () => soundsOn,
  () => (typeof AudioContext === 'undefined' ? null : (new AudioContext() as unknown as AudioLike)),
);

/**
 * APP-10.6: pressing any button makes a soft tap; the main button a rounder boop (APP-10.7).
 * One listener for the whole window, so every button gets it without each one knowing.
 * Disabled buttons never fire a click, so they stay silent.
 */
export function listenForButtonPresses(
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  play: (name: SoundName) => void = playSound,
): () => void {
  const onClick = (event: Event) => {
    const button = (event.target as Element | null)?.closest?.('button');
    // A button that makes its own sound (the Home wordmark replays the opening) opts out.
    if (!button || button.hasAttribute('data-own-sound')) return;
    play(button.classList.contains('button--main') ? 'boop' : 'tap');
  };
  target.addEventListener('click', onClick, true);
  return () => target.removeEventListener('click', onClick, true);
}
