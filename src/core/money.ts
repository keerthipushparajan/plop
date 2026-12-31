import { findCurrency } from './currencies';

// Money is whole minor units (paise, pence, cents) plus a currency code, never floating
// point (CLAUDE.md 9.4). Conversion uses exact integer maths.

export interface Money {
  minor: number;
  currency: string;
}

export type Rate = { ok: true; numerator: bigint; denominator: bigint } | { ok: false };

/**
 * Reads a typed exchange rate such as "83.25" or "0,012". Must be more than zero. "1,650"
 * could be 1650 or 1.65 depending on the country, so it is refused rather than guessed.
 */
export function parseRate(typed: string): Rate {
  if (/^[1-9]\d{0,2},\d{3}$/.test(typed.trim())) return { ok: false };
  const text = typed.trim().replace(/,/g, '.');
  const match = text.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return { ok: false };
  const decimals = match[2] ?? '';
  const numerator = BigInt(match[1]! + decimals);
  if (numerator === 0n) return { ok: false };
  return { ok: true, numerator, denominator: 10n ** BigInt(decimals.length) };
}

/**
 * APP-05.3 / spec 4.3: converts using "1 FROM = rate TO", rounding half away from zero to
 * the target currency's smallest unit.
 */
export function convertMoney(amount: Money, to: string, rate: Extract<Rate, { ok: true }>): Money {
  const fromDigits = findCurrency(amount.currency)?.minorUnits ?? 2;
  const toDigits = findCurrency(to)?.minorUnits ?? 2;
  let numerator = BigInt(amount.minor) * rate.numerator;
  let denominator = rate.denominator;
  if (toDigits >= fromDigits) numerator *= 10n ** BigInt(toDigits - fromDigits);
  else denominator *= 10n ** BigInt(fromDigits - toDigits);
  const negative = numerator < 0n;
  const abs = negative ? -numerator : numerator;
  const rounded = (abs * 2n + denominator) / (denominator * 2n);
  return { minor: Number(negative ? -rounded : rounded), currency: to };
}

/** For people to read, e.g. "₹1,250.00". */
export function formatMoney(money: Money, locale?: string): string {
  const digits = findCurrency(money.currency)?.minorUnits ?? 2;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: money.currency, minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(money.minor / 10 ** digits);
}

/**
 * PROD-01: reads a typed price such as "32,000", "₹ 32,000.50" or "1.299,00" into minor units.
 * Commas and spaces are thousands separators unless a comma is followed by exactly two
 * digits at the end (European decimals). Empty text means "no price yet" (null).
 */
export function parsePrice(typed: string, currency: string): Money | null | 'invalid' {
  let text = typed.replace(/[^\d.,]/g, '');
  if (!text) return typed.trim() === '' ? null : 'invalid';
  if (/,\d{2}$/.test(text) && !/\.\d+$/.test(text)) text = text.replace(/\./g, '').replace(',', '.');
  text = text.replace(/,/g, '');
  const match = text.match(/^(\d+)(?:\.(\d*))?$/);
  if (!match) return 'invalid';
  const digits = findCurrency(currency)?.minorUnits ?? 2;
  const fraction = (match[2] ?? '').padEnd(digits, '0');
  if (fraction.length > digits && /[1-9]/.test(fraction.slice(digits))) return 'invalid';
  const minor = Number(match[1]) * 10 ** digits + Number(fraction.slice(0, digits) || '0');
  return Number.isSafeInteger(minor) ? { minor, currency } : 'invalid';
}

/** The same amount as someone would type it, for a price box: "68,500" or "1,250.50". parsePrice reads it back. */
export function amountText({ minor, currency }: Money): string {
  const digits = findCurrency(currency)?.minorUnits ?? 2;
  const places = minor % 10 ** digits === 0 ? 0 : digits;
  // Grouped like the totals beside it: 2,00,000 on a computer set to India, 200,000 elsewhere. Always
  // with commas and a decimal point, which parsePrice reads the same way everywhere.
  const lakhs = new Intl.NumberFormat().format(1234567) === '12,34,567';
  return (minor / 10 ** digits).toLocaleString(lakhs ? 'en-IN' : 'en-GB', { minimumFractionDigits: places, maximumFractionDigits: places });
}
