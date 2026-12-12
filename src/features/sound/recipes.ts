// APP-10: every sound is synthesised from a tiny recipe, so there are no sound files.
// A sound is one or more notes. Each note is a single tone whose pitch glides from
// `fromHz` to `toHz`, starting `atMs` into the sound, with a quick attack and a soft decay.
// `peakGain` is kept low so sounds stay quiet (0 to 1 scale).

export interface SoundNote {
  fromHz: number;
  toHz: number;
  atMs?: number;
  attackMs: number;
  durationMs: number;
  peakGain: number;
  wave: 'sine' | 'triangle';
}

const letter = (hz: number): SoundNote[] => [{ fromHz: hz * 1.9, toHz: hz, attackMs: 5, durationMs: 120, peakGain: 0.09, wave: 'sine' }];

export const SOUNDS = {
  /** APP-10.5: the four letters of the opening each land with a plop, rising in pitch. */
  letter1: letter(330),
  letter2: letter(392),
  letter3: letter(440),
  letter4: letter(523),
  /** The cobalt full stop landing in the opening animation (APP-08): a deeper plop. */
  plop: [{ fromHz: 620, toHz: 170, attackMs: 6, durationMs: 170, peakGain: 0.12, wave: 'sine' }],
  /** APP-10.5: the striped splash, a short sparkle of three high notes. */
  splash: [
    { fromHz: 1568, toHz: 1480, atMs: 0, attackMs: 4, durationMs: 90, peakGain: 0.04, wave: 'triangle' },
    { fromHz: 2093, toHz: 1976, atMs: 55, attackMs: 4, durationMs: 90, peakGain: 0.035, wave: 'triangle' },
    { fromHz: 2637, toHz: 2489, atMs: 110, attackMs: 4, durationMs: 120, peakGain: 0.03, wave: 'triangle' },
  ],
  /** APP-10.6: any button press, a soft tap. */
  tap: [{ fromHz: 900, toHz: 520, attackMs: 3, durationMs: 60, peakGain: 0.05, wave: 'sine' }],
  /** APP-10.7 (Proposed): the main button, a rounder boop. */
  boop: [{ fromHz: 300, toHz: 520, attackMs: 6, durationMs: 130, peakGain: 0.08, wave: 'sine' }],
} satisfies Record<string, SoundNote[]>;

export type SoundName = keyof typeof SOUNDS;

/** APP-10.1 limits, shared with the tests. */
export const MAX_SOUND_MS = 300;
export const MAX_PEAK_GAIN = 0.2;

/** How long a sound lasts from its first note's start to its last note's end. */
export function soundLength(notes: readonly SoundNote[]): number {
  return Math.max(...notes.map((n) => (n.atMs ?? 0) + n.durationMs));
}
