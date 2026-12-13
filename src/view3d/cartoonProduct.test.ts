import { describe, expect, it } from 'vitest';
import { coloursFor, photoColoursFor } from './cartoonProduct';

describe('VIEW-05.12 hand-picked cartoon colours', () => {
  const look = { palette: { main: '#808080', accent: '#a0a0a0', trim: '#202020', light: '#f0f0f0', edge: '#606060', patterned: false }, pattern: null, photo: null };

  it('a picked colour is used exactly as picked; the others still come from the photo', () => {
    const fromPhoto = photoColoursFor({ category: 'Seating' }, look);
    const drawn = coloursFor({ category: 'Seating', colours: { main: '#2E6B4F' } }, look);
    expect(drawn.main).toBe('#2E6B4F');
    expect(drawn.trim).toBe(fromPhoto.trim);
  });

  it('with nothing picked it is the photo colours', () => {
    expect(coloursFor({ category: 'Seating', colours: {} }, look)).toEqual(photoColoursFor({ category: 'Seating' }, look));
    expect(coloursFor({ category: 'Seating' }, null)).toEqual(photoColoursFor({ category: 'Seating' }, null));
  });
});
