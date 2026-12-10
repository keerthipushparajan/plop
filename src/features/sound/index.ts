import { createSoundPlayer, type AudioLike } from './player';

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
