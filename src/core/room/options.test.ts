import { describe, expect, it } from 'vitest';
import { costRoom } from '../../../tests/fixtures/costRoom';
import { addOption, favouriteRoom, isFavouriteOpen, nextOptionName, openOption, optionOf, removeOption, renameOption, setFavourite, usedIn } from './options';
import { roomFileSchema } from './schema';

const two = () => addOption(costRoom(), 'b', 'option b');
const without = (r: ReturnType<typeof costRoom>, id: string) => ({ ...r, products: r.products.filter((p) => p.productId !== id) });

describe('OPT-01 design options', () => {
  it('OPT-01.4 a new option is a copy, opened, and changing it leaves the first one alone', () => {
    const room = without(two(), 'sofa');
    expect(room.options.openId).toBe('b');
    expect(room.products).toHaveLength(4);
    const back = openOption(room, 'first');
    expect({ ...back, options: null }).toEqual({ ...costRoom(), options: null });
    expect(openOption(back, 'b')).toEqual(room);
    expect(roomFileSchema.parse(JSON.parse(JSON.stringify(room)))).toEqual(room);
  });
  it('OPT-01.4 walls, doors and windows are shared by every option', () => {
    const room = { ...two(), ceilingMm: 3000, openings: [] };
    expect(openOption(room, 'first')).toMatchObject({ ceilingMm: 3000, openings: [] });
  });
  it('OPT-01.5 the favourite counts, whichever one is open', () => {
    const room = without(two(), 'sofa');
    expect(isFavouriteOpen(room)).toBe(false);
    expect(favouriteRoom(room).products).toHaveLength(5);
    const chosen = setFavourite(room, 'b');
    expect(isFavouriteOpen(chosen)).toBe(true);
    expect(favouriteRoom(chosen).products).toHaveLength(4);
    expect(setFavourite(room, 'nope')).toBe(room);
  });
  it('OPT-01.3 names: the next free letter, renaming, never empty', () => {
    expect(nextOptionName(costRoom())).toBe('option b');
    expect(nextOptionName(renameOption(two(), 'first', 'Cosy'))).toBe('option a');
    expect(optionOf(renameOption(two(), 'b', '  Grey sofa '), 'b')!.name).toBe('Grey sofa');
    const room = two();
    expect(renameOption(room, 'b', '   ')).toBe(room);
  });
  it('OPT-01.3 taking an option away always leaves one open and one favourite', () => {
    const open = without(two(), 'sofa');
    const gone = removeOption(open, 'b');
    expect(gone.options).toEqual(costRoom().options);
    expect(gone.products).toHaveLength(5);
    const favourite = removeOption(open, 'first');
    expect(favourite.options).toMatchObject({ openId: 'b', favouriteId: 'b' });
    expect(favourite.products).toHaveLength(4);
    expect(removeOption(gone, 'first')).toBe(gone);
  });
  it('PROD-03.1 "used in" counts every option', () => {
    expect(usedIn(without(two(), 'sofa')).productIds).toContain('sofa');
  });
});
