import { z } from 'zod';
import { findCurrency } from './currencies';
import { convertMoney, parseRate, type Money } from './money';

// APP-05.3: exchange rates for one project. plop. works offline, so the person types them.
// A product's own price is never changed: the library is shared by every project, so each
// project keeps its rates and works out what to show from the price as it was typed.

/** "1 `one` is worth `equals` of the other currency", kept exactly as it was typed. */
export const exchangeRateSchema = z.object({
  one: z.string().refine((c) => findCurrency(c) !== undefined, 'Unknown currency'),
  equals: z.string().refine((typed) => parseRate(typed).ok, 'Not a rate'),
});
export type ExchangeRate = z.infer<typeof exchangeRateSchema>;

/** The project's rates, by the currency a price was typed in. */
export const ratesSchema = z.record(z.string(), exchangeRateSchema);
export type Rates = z.infer<typeof ratesSchema>;

// Roughly the most valuable first. Only decides which way round the question is asked, so
// people type "120" and not "0.0083". It never takes part in a conversion.
const MOST_VALUABLE_FIRST = ['GBP', 'CHF', 'EUR', 'USD', 'SGD', 'CAD', 'AUD', 'NZD', 'SAR', 'AED', 'MYR', 'SEK', 'ZAR', 'INR', 'JPY', 'LKR'];

/** Which currency the question is asked for one of, and which one the answer is in. */
export function askRate(a: string, b: string): { one: string; other: string } {
  return MOST_VALUABLE_FIRST.indexOf(a) <= MOST_VALUABLE_FIRST.indexOf(b) ? { one: a, other: b } : { one: b, other: a };
}

/** A price in the project's currency, or null when there is no usable rate for it yet. */
export function priceIn(price: Money, currency: string, rates: Rates): Money | null {
  if (price.currency === currency) return price;
  const saved = rates[price.currency];
  if (!saved || (saved.one !== price.currency && saved.one !== currency)) return null;
  const rate = parseRate(saved.equals);
  if (!rate.ok) return null;
  const perPrice = saved.one === price.currency ? rate : { ok: true as const, numerator: rate.denominator, denominator: rate.numerator };
  const converted = convertMoney(price, currency, perPrice);
  return Number.isSafeInteger(converted.minor) ? converted : null;
}

/** The currencies, other than the project's, that these prices were typed in. */
export function currenciesToConvert(prices: readonly (Money | null)[], currency: string): string[] {
  return [...new Set(prices.flatMap((p) => (p && p.currency !== currency ? [p.currency] : [])))].sort();
}
