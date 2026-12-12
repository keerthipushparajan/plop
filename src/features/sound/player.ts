import { SOUNDS, type SoundName, type SoundNote } from './recipes';

/** Just the parts of the Web Audio API the player uses, so tests can pass a fake. */
export interface AudioLike {
  currentTime: number;
  destination: unknown;
  state: string;
  resume(): Promise<void>;
  createOscillator(): {
    type: string;
    frequency: { setValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void };
    connect(node: unknown): void;
    start(t: number): void;
    stop(t: number): void;
  };
  createGain(): {
    gain: { setValueAtTime(v: number, t: number): void; linearRampToValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void };
    connect(node: unknown): void;
  };
}

/**
 * Plays sounds when they are switched on (APP-10.2). Never throws: a computer without a
 * sound device simply stays silent (APP-10.3).
 */
export function createSoundPlayer(isOn: () => boolean, makeAudio: () => AudioLike | null) {
  let audio: AudioLike | null | undefined;

  return function play(name: SoundName): void {
    if (!isOn()) return;
    try {
      if (audio === undefined) audio = makeAudio();
      if (!audio) return;
      if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
      const now = audio.currentTime;
      for (const r of SOUNDS[name] as readonly SoundNote[]) {
        const start = now + (r.atMs ?? 0) / 1000;
        const end = start + r.durationMs / 1000;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        tone.type = r.wave;
        tone.frequency.setValueAtTime(r.fromHz, start);
        tone.frequency.exponentialRampToValueAtTime(r.toHz, end);
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.linearRampToValueAtTime(r.peakGain, start + r.attackMs / 1000);
        volume.gain.exponentialRampToValueAtTime(0.0001, end);
        tone.connect(volume);
        volume.connect(audio.destination);
        tone.start(start);
        tone.stop(end);
      }
    } catch {
      audio = null;
    }
  };
}
