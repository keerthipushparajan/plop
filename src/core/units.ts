import type { UnitSystem } from './settings';

// The one shared units module (CLAUDE.md 9.1, 9.5). The model stores millimetres; this file
// turns what people type into millimetres, and millimetres into what people read.

export const MM_PER_INCH = 25.4;
const MM_PER = { mm: 1, cm: 10, m: 1000, in: MM_PER_INCH, ft: MM_PER_INCH * 12 } as const;
type Unit = keyof typeof MM_PER;

const UNIT_WORDS: Record<string, Unit> = {
  mm: 'mm', millimetre: 'mm', millimetres: 'mm', millimeter: 'mm', millimeters: 'mm',
  cm: 'cm', centimetre: 'cm', centimetres: 'cm', centimeter: 'cm', centimeters: 'cm',
  m: 'm', metre: 'm', metres: 'm', meter: 'm', meters: 'm',
  in: 'in', inch: 'in', inches: 'in', '"': 'in', '″': 'in', "''": 'in',
  ft: 'ft', foot: 'ft', feet: 'ft', "'": 'ft', '′': 'ft',
};

export type ParseResult = { ok: true; mm: number } | { ok: false; reason: 'empty' | 'unreadable' | 'negative' };

/** Rounds to 0.1 mm, the precision lengths are saved at (CLAUDE.md 9.1). */
export const roundMm = (mm: number) => Math.round(mm * 10) / 10;

/** A number such as 3.2, 3,2, 1,200 or 6 1/2. */
function readNumber(text: string): number | null {
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const whole = Number(fraction[1] ?? 0);
    const den = Number(fraction[3]);
    return den === 0 ? null : whole + Number(fraction[2]) / den;
  }
  let t = text;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ''); // 1,200 or 1,200.5
  else if (/^\d+,\d+$/.test(t)) t = t.replace(',', '.'); // 3,2 written the European way
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

/**
 * Reads a length as people type it: "3.2 m", "320cm", "3200" (your default unit: mm for
 * metric, inches for imperial), "10' 6\"", "10ft 6in", "6 1/2 in", "2 m 15 cm".
 */
export function parseLength(typed: string, system: UnitSystem): ParseResult {
  const text = typed.trim().toLowerCase().replace(/\s+/g, ' ');
  if (text === '') return { ok: false, reason: 'empty' };
  if (text.startsWith('-') || text.startsWith('−')) return { ok: false, reason: 'negative' };

  // Split into (number, unit) pairs, e.g. "10' 6 1/2\"" -> [10, ft], [6 1/2, in].
  const pattern = /((?:\d+\s+)?\d+\s*\/\s*\d+|[\d.,]+)\s*(millimet(?:re|er)s?|centimet(?:re|er)s?|met(?:re|er)s?|inch(?:es)?|feet|foot|mm|cm|m|in|ft|''|["″'′])?/gy;
  let total = 0;
  let parts = 0;
  let lastUnit: Unit | null = null;
  let index = 0;
  while (index < text.length) {
    if (text[index] === ' ') { index += 1; continue; }
    pattern.lastIndex = index;
    const match = pattern.exec(text);
    if (!match || match[0] === '') return { ok: false, reason: 'unreadable' };
    const value = readNumber(match[1]!.trim());
    if (value === null) return { ok: false, reason: 'unreadable' };
    let unit = match[2] ? UNIT_WORDS[match[2]] : undefined;
    if (!unit) {
      // A bare number after feet means inches (10' 6); after metres, centimetres (2 m 15).
      if (lastUnit === 'ft') unit = 'in';
      else if (lastUnit === 'm') unit = 'cm';
      else if (parts === 0) unit = system === 'metric' ? 'mm' : 'in';
      else return { ok: false, reason: 'unreadable' };
    }
    total += value * MM_PER[unit];
    lastUnit = unit;
    parts += 1;
    index = pattern.lastIndex;
  }
  if (!Number.isFinite(total)) return { ok: false, reason: 'unreadable' };
  return { ok: true, mm: roundMm(total) };
}

/** Shows a length: nearest millimetre (metric) or nearest 1/8 inch (imperial), spec 4.1. */
export function formatLength(mm: number, system: UnitSystem): string {
  if (system === 'metric') return `${Math.round(mm)} mm`;
  const eighths = Math.round((mm / MM_PER_INCH) * 8);
  const feet = Math.floor(eighths / 96);
  const restEighths = eighths - feet * 96;
  const inches = Math.floor(restEighths / 8);
  let frac = restEighths - inches * 8;
  let den = 8;
  while (frac > 0 && frac % 2 === 0) { frac /= 2; den /= 2; }
  const inchText = `${inches}${frac ? ` ${frac}/${den}` : ''}"`;
  return feet > 0 ? `${feet}' ${inchText}` : inchText;
}

/** Short labels for drawings: "4.20 m" on metric plans, feet and inches on imperial ones. */
export function formatPlanLength(mm: number, system: UnitSystem): string {
  return system === 'metric' ? `${(Math.round(mm / 10) / 100).toFixed(2)} m` : formatLength(mm, system);
}
