import { describe, expect, it } from 'vitest';
import { CURRENCIES } from '../core/currencies';
import { lastOpenedLabel } from '../core/lastOpened';
import { paintNameShown, READY_COLOURS } from '../core/room/readyColours';
import { wallLetter } from '../core/room/geometry';
import { itemStrings } from './room/items/strings';
import { roomProductStrings } from './room/products/strings';

// APP-12: every word plop. writes itself is lowercase; what the user typed stays as typed.
const modules = {
  ...import.meta.glob('./**/*trings.ts', { eager: true }),
  ...import.meta.glob('../features/**/strings.ts', { eager: true }),
  ...import.meta.glob('../view3d/strings.ts', { eager: true }),
  ...import.meta.glob('../core/costs/words.ts', { eager: true, import: 'costWords' }),
  ...import.meta.glob('../core/deck/words.ts', { eager: true, import: 'deckWords' }),
  ...import.meta.glob('../plan2d/strings.ts', { eager: true }),
} as Record<string, Record<string, unknown>>;

/** Not words: colour codes, the real name of a folder, and units people know with a capital (kelvin, litres). */
const NOT_WORDS = /#[0-9A-F]{6}|Documents › PLOP Projects|\d+K\b\+?| K$| L$/g;
const GUESSES: unknown[][] = [
  Array(8).fill('x'), Array(8).fill(1), Array(8).fill(3), Array(8).fill(0), Array(8).fill(null), Array(8).fill(true),
  [['x', 'y', 'z']], [['x']], ['tile', 'x', 'x', 'x'], ['wallpaper', 'x', 'x', 'x'], ['fabric', 'x', 'x', 'x'], ['x', 1], [1, 'x'], [1, 'x', 1], ['x', 1, 1], ['x', true], [1, true],
];

function wordsIn(value: unknown, at: string, out: [string, string][]) {
  if (typeof value === 'string') out.push([at, value]);
  else if (typeof value === 'function') {
    let answered = false;
    for (const args of GUESSES) {
      try {
        const said: unknown = (value as (...a: unknown[]) => unknown)(...args);
        if (typeof said === 'string') { out.push([at, said]); answered = true; }
      } catch { /* these arguments don't fit this sentence; another guess will */ }
    }
    if (!answered && !/itemName|categoryName/.test(at)) out.push([at, 'NO GUESS FITS']);
  } else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) wordsIn(v, `${at}.${k}`, out);
}

describe('APP-12 lowercase, with a vibey period', () => {
  it('APP-12.1 every word in every strings file is lowercase', () => {
    expect(Object.keys(modules).length).toBeGreaterThan(17);
    const words: [string, string][] = [];
    for (const [file, exports] of Object.entries(modules)) wordsIn(exports, file, words);
    expect(words.length).toBeGreaterThan(700);
    expect(words.filter(([, w]) => /\p{Lu}/u.test(w.replace(NOT_WORDS, '')))).toEqual([]);
  });

  it('APP-12.1 wall letters, currency names, ready colours and dates are lowercase too', () => {
    expect([0, 1, 26].map(wallLetter)).toEqual(['a', 'b', 'aa']);
    for (const name of [...CURRENCIES, ...READY_COLOURS].map((c) => c.name)) expect(name).toBe(name.toLowerCase());
    expect(lastOpenedLabel('2026-03-04T10:00:00', new Date('2026-12-29T10:00:00'))).toBe('opened 4 mar');
  });

  it('APP-12.1 shortcuts written on a screen are lowercase on Windows and on Mac', () => {
    const screens = import.meta.glob(['./**/*.tsx', '../ui/**/*.tsx'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
    expect(Object.keys(screens).length).toBeGreaterThan(30);
    // Quoted text only: notes in the code may still say Ctrl+V.
    const capital = Object.entries(screens).flatMap(([file, code]) => [...code.matchAll(/['"`](⌘\p{Lu}|Ctrl\+\w)['"`]/gu)].map((m) => `${file}: ${m[1]}`));
    expect(capital).toEqual([]);
  });

  it('APP-12.2 names the user typed stay exactly as typed', () => {
    expect(roomProductStrings.added('Velvet Armchair', null)).toBe('plop. Velvet Armchair is in.');
    expect(roomProductStrings.onTop('IKEA Table')).toBe('on the IKEA Table');
    expect(itemStrings.lockedDrag('AC Unit')).toContain("AC Unit's locked. it's not going anywhere.");
    expect(roomProductStrings.lockedMove('Shelves')).toContain('Shelves is locked.');
  });

  it('APP-12.1 / 12.2 a ready-made colour saved with a capital before 0.37.0 shows in lowercase; a name typed by hand does not change', () => {
    expect(paintNameShown({ hex: '#F2E6D3', name: 'Oat milk' })).toBe('oat milk');
    expect(paintNameShown({ hex: '#F2E6D3', name: 'Mum’s Kitchen' })).toBe('Mum’s Kitchen');
    expect(paintNameShown({ hex: '#123456', name: 'Oat milk' })).toBe('Oat milk');
  });
});
