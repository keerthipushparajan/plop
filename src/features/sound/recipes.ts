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

// A bright, bouncy note: starts a little sharp and settles onto its pitch, like a ball landing.
const letter = (hz: number): SoundNote[] => [
  { fromHz: hz * 1.25, toHz: hz, attackMs: 6, durationMs: 170, peakGain: 0.1, wave: 'triangle' },
];

export const SOUNDS = {
  /** APP-10.5: the four letters climb a cheerful scale, C, E, G, high C, each heard on its own. */
  letter1: letter(523),
  letter2: letter(659),
  letter3: letter(784),
  letter4: letter(1047),
  /** The cobalt full stop (APP-08): a deeper, rounder plop with a little bounce back up. */
  plop: [
    { fromHz: 392, toHz: 196, atMs: 0, attackMs: 6, durationMs: 150, peakGain: 0.13, wave: 'sine' },
    { fromHz: 262, toHz: 330, atMs: 140, attackMs: 6, durationMs: 120, peakGain: 0.07, wave: 'sine' },
  ],
  /** APP-10.5: the striped splash, a quick sparkle running up four high notes as the rings spread. */
  splash: [
    { fromHz: 1047, toHz: 1047, atMs: 0, attackMs: 4, durationMs: 110, peakGain: 0.045, wave: 'triangle' },
    { fromHz: 1319, toHz: 1319, atMs: 60, attackMs: 4, durationMs: 110, peakGain: 0.04, wave: 'triangle' },
    { fromHz: 1568, toHz: 1568, atMs: 120, attackMs: 4, durationMs: 110, peakGain: 0.035, wave: 'triangle' },
    { fromHz: 2093, toHz: 2093, atMs: 180, attackMs: 4, durationMs: 120, peakGain: 0.03, wave: 'triangle' },
  ],
  /** APP-10.6: any button press, a soft tap. */
  tap: [{ fromHz: 900, toHz: 520, attackMs: 3, durationMs: 60, peakGain: 0.05, wave: 'sine' }],
  /** APP-10.7: the main (tomato) button, a rounder boop. */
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
