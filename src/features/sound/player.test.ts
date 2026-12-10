import { describe, expect, it, vi } from 'vitest';
import { createSoundPlayer, type AudioLike } from './player';
import { MAX_PEAK_GAIN, MAX_SOUND_MS, SOUNDS } from './recipes';

function fakeAudio() {
  const started: number[] = [];
  const audio: AudioLike = {
    currentTime: 0,
    destination: {},
    state: 'running',
    resume: () => Promise.resolve(),
    createOscillator: () => ({
      type: '',
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: (t: number) => started.push(t),
      stop: vi.fn(),
    }),
    createGain: () => ({
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
  };
  return { audio, started };
}

describe('APP-10 sound effects', () => {
  it('APP-10.1 every sound is short and quiet', () => {
    for (const recipe of Object.values(SOUNDS)) {
      expect(recipe.durationMs).toBeLessThanOrEqual(MAX_SOUND_MS);
      expect(recipe.peakGain).toBeLessThanOrEqual(MAX_PEAK_GAIN);
      expect(recipe.attackMs).toBeLessThan(recipe.durationMs);
    }
  });

  it('APP-10.2 plays when sounds are on', () => {
    const { audio, started } = fakeAudio();
    createSoundPlayer(() => true, () => audio)('plop');
    expect(started).toHaveLength(1);
  });

  it('APP-10.2 stays silent when sounds are switched off, without even opening the sound device', () => {
    const makeAudio = vi.fn(() => fakeAudio().audio);
    createSoundPlayer(() => false, makeAudio)('plop');
    expect(makeAudio).not.toHaveBeenCalled();
  });

  it('APP-10.3 a computer without a sound device stays silent and never crashes', () => {
    expect(() => createSoundPlayer(() => true, () => null)('plop')).not.toThrow();
    const broken = () => { throw new Error('no audio device'); };
    expect(() => createSoundPlayer(() => true, broken)('plop')).not.toThrow();
  });
});
