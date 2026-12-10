// APP-10: every sound is synthesised from a tiny recipe, so there are no sound files.
// A recipe is a single tone whose pitch glides from `fromHz` to `toHz`, with a quick
// attack and a soft decay. `peakGain` is kept low so sounds stay quiet (0 to 1 scale).

export interface SoundRecipe {
  fromHz: number;
  toHz: number;
  attackMs: number;
  durationMs: number;
  peakGain: number;
  wave: 'sine' | 'triangle';
}

export const SOUNDS = {
  /** The cobalt full stop landing in the opening animation (APP-08). */
  plop: { fromHz: 620, toHz: 170, attackMs: 6, durationMs: 170, peakGain: 0.12, wave: 'sine' },
} satisfies Record<string, SoundRecipe>;

export type SoundName = keyof typeof SOUNDS;

/** APP-10.1 limits, shared with the tests. */
export const MAX_SOUND_MS = 300;
export const MAX_PEAK_GAIN = 0.2;
