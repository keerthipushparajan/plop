import { describe, expect, it } from 'vitest';
import { CURRENCIES } from './currencies';
import { askRate, currenciesToConvert, exchangeRateSchema, priceIn } from './rates';

const lamp = { minor: 1_200_000, currency: 'INR' };

describe('APP-05.3 exchange rates', () => {
  it('APP-05.3 a 12,000 rupee lamp at 120 rupees to the pound is 100 pounds', () => {
    expect(priceIn(lamp, 'GBP', { INR: { one: 'GBP', equals: '120' } })).toEqual({ minor: 10_000, currency: 'GBP' });
    expect(lamp).toEqual({ minor: 1_200_000, currency: 'INR' });
  });
  it('APP-05.3 works the other way round, and with currencies that have no pence', () => {
    expect(priceIn({ minor: 10_000, currency: 'GBP' }, 'INR', { GBP: { one: 'GBP', equals: '120' } })).toEqual(lamp);
    expect(priceIn({ minor: 1500, currency: 'JPY' }, 'USD', { JPY: { one: 'USD', equals: '150' } })).toEqual({ minor: 1000, currency: 'USD' });
  });
  it('APP-05.3 leaves a price alone in its own currency, and says when there is no rate that fits', () => {
    expect(priceIn(lamp, 'INR', {})).toBe(lamp);
    expect(priceIn(lamp, 'GBP', {})).toBeNull();
    // A rate kept from when the project was in dollars says nothing about pounds.
    expect(priceIn(lamp, 'GBP', { INR: { one: 'USD', equals: '83' } })).toBeNull();
  });
  it('APP-05.3 asks for one of the more valuable currency, whichever way the change goes', () => {
    expect(askRate('INR', 'GBP')).toEqual({ one: 'GBP', other: 'INR' });
    expect(askRate('GBP', 'INR')).toEqual({ one: 'GBP', other: 'INR' });
    // Every currency plop. offers has a place in the order.
    for (const c of CURRENCIES) if (c.code !== 'LKR') expect(askRate(c.code, 'LKR').one).toBe(c.code);
  });
  it('APP-05.3 lists each other currency once, and skips products with no price', () => {
    expect(currenciesToConvert([lamp, null, { minor: 1, currency: 'USD' }, lamp, { minor: 1, currency: 'GBP' }], 'GBP')).toEqual(['INR', 'USD']);
  });
  it('APP-05.3 refuses a rate that is not a number, is zero, or could be read two ways', () => {
    for (const equals of ['', 'lots', '0', '-3', '1,650']) expect(exchangeRateSchema.safeParse({ one: 'GBP', equals }).success).toBe(false);
    for (const equals of ['120', '1650', '1.65', '0,012']) expect(exchangeRateSchema.safeParse({ one: 'GBP', equals }).success).toBe(true);
  });
});
