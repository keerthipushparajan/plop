import { describe, expect, it } from 'vitest';
import { lastOpenedLabel } from './lastOpened';

describe('PROJ-02.3 cards say when each project was last opened', () => {
  const now = new Date(2026, 11, 10, 21, 0);
  it('PROJ-02.3 today, yesterday and days ago', () => {
    expect(lastOpenedLabel(new Date(2026, 11, 10, 0, 5).toISOString(), now)).toBe('opened today');
    expect(lastOpenedLabel(new Date(2026, 11, 9, 23, 59).toISOString(), now)).toBe('opened yesterday');
    expect(lastOpenedLabel(new Date(2026, 11, 4, 12).toISOString(), now)).toBe('opened 6 days ago');
  });
  it('PROJ-02.3 older projects show the date, with the year if it is a different year', () => {
    expect(lastOpenedLabel(new Date(2026, 9, 1).toISOString(), now)).toBe('opened 1 Oct');
    expect(lastOpenedLabel(new Date(2025, 9, 1).toISOString(), now)).toBe('opened 1 Oct 2025');
  });
  it('PROJ-02.3 a clock set slightly wrong never shows a future time', () => {
    expect(lastOpenedLabel(new Date(2026, 11, 12).toISOString(), now)).toBe('opened today');
  });
});
