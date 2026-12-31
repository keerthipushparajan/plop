import { describe, expect, it } from 'vitest';
import { findLink } from './link';

describe('COST-03.2 the web address in "where it\'s from"', () => {
  it('COST-03.2 finds it among other words', () => {
    expect(findLink('the shop, https://example.com/sofa.')).toBe('https://example.com/sofa');
    expect(findLink('(www.example.com/lamp)')).toBe('https://www.example.com/lamp');
    expect(findLink('https://example.com/lamp_(small)?a=1&b=2')).toBe('https://example.com/lamp_(small)?a=1&b=2');
  });
  it('COST-03.2 says nothing when there is none', () => {
    for (const typed of ['', "amma's old one", 'http://', 'javascript:alert(1)', 'www.']) expect(findLink(typed)).toBeNull();
  });
});
