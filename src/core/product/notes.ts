import type { ProductSetting } from './schema';

// PROD-01.4: everyday words in the notes pre-select settings. Simple word matching, not AI.
// Order matters only for display. Each setting lists the words that suggest it.
const WORDS: [ProductSetting, RegExp][] = [
  ['power', /needs power|plug|electric|socket|lamp|light|bulb/],
  ['clear', /\bdoors?\b|drawers?|pull.?out|opens|hinged/],
  ['top', /on top|holds|surface|table ?top/],
  ['warm', /warm|cosy|cozy|amber|2700/],
  ['cool', /cool|white light|daylight|crisp|4000|5000|6500/],
  ['soft', /soft|diffus|glow|gentle|scatter/],
  ['focused', /spot|focus|reading|direct|beam/],
  ['bright', /bright|strong/],
  ['dim', /\bdim\b|low light|mood/],
];

/** The settings the notes suggest. "not harsh" style negatives are left to the person to adjust. */
export function settingsFromNotes(notes: string): ProductSetting[] {
  const text = notes.toLowerCase();
  const picked = WORDS.filter(([, re]) => re.test(text)).map(([k]) => k);
  // Warm and cool can't both be true: the first one mentioned wins.
  if (picked.includes('warm') && picked.includes('cool')) {
    const warmAt = text.search(WORDS.find(([k]) => k === 'warm')![1]);
    const coolAt = text.search(WORDS.find(([k]) => k === 'cool')![1]);
    return picked.filter((k) => k !== (warmAt <= coolAt ? 'cool' : 'warm'));
  }
  return picked;
}

/** Keeps what the person chose by hand, swapping only what the notes picked last time. */
export function updatePicks(current: readonly ProductSetting[], pickedBefore: readonly ProductSetting[], pickedNow: readonly ProductSetting[]): ProductSetting[] {
  const kept = current.filter((k) => !pickedBefore.includes(k) || pickedNow.includes(k));
  return [...kept, ...pickedNow.filter((k) => !kept.includes(k))];
}
