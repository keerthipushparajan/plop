import { describe, expect, it } from 'vitest';
import { amountText, convertMoney, formatMoney, parsePrice, parseRate } from './money';

const rate = (typed: string) => {
  const r = parseRate(typed);
  if (!r.ok) throw new Error('bad rate');
  return r;
};

describe('APP-05.3 converting a project to another currency', () => {
  it('APP-05.3 uses the rate typed, exactly', () => {
    // $1,250.00 at 1 USD = 83.25 INR is ₹104,062.50
    expect(convertMoney({ minor: 125000, currency: 'USD' }, 'INR', rate('83.25'))).toEqual({ minor: 10406250, currency: 'INR' });
  });
  it('APP-05.3 rounds half away from zero to the smallest coin', () => {
    expect(convertMoney({ minor: 1, currency: 'USD' }, 'GBP', rate('0.5'))).toEqual({ minor: 1, currency: 'GBP' });
    expect(convertMoney({ minor: 1, currency: 'USD' }, 'GBP', rate('0.49'))).toEqual({ minor: 0, currency: 'GBP' });
  });
  it('APP-05.3 handles currencies without minor units, both ways', () => {
    expect(convertMoney({ minor: 10000, currency: 'GBP' }, 'JPY', rate('190.5'))).toEqual({ minor: 19050, currency: 'JPY' });
    expect(convertMoney({ minor: 19050, currency: 'JPY' }, 'GBP', rate('0.00525'))).toEqual({ minor: 10001, currency: 'GBP' });
  });
  it('APP-05.3 huge amounts stay exact', () => {
    expect(convertMoney({ minor: 900_000_000_000, currency: 'INR' }, 'USD', rate('0.012')).minor).toBe(10_800_000_000);
  });
  it('APP-05.3 rates must be positive numbers', () => {
    for (const bad of ['', '0', '0.00', '-1', 'abc', '1.2.3']) expect(parseRate(bad).ok).toBe(false);
    expect(parseRate('0,012').ok).toBe(true);
  });
  it('spec 4.3 prices show with the right symbol and decimals', () => {
    expect(formatMoney({ minor: 125000, currency: 'GBP' }, 'en-GB')).toBe('£1,250.00');
    expect(formatMoney({ minor: 1500, currency: 'JPY' }, 'en-GB')).toBe('JP¥1,500');
  });
});

describe('COST-01.4 an amount as it stands in a price box', () => {
  it('COST-01.4 reads back as the same amount, whatever its size', () => {
    for (const currency of ['INR', 'GBP', 'JPY']) for (const minor of [0, 5, 50, 100, 125050, 6850000, 1234567890]) expect(parsePrice(amountText({ minor, currency }), currency)).toEqual({ minor, currency });
    expect(amountText({ minor: 125050, currency: 'GBP' })).toBe('1,250.50');
    expect(amountText({ minor: 125000, currency: 'GBP' })).toBe('1,250');
  });
});
