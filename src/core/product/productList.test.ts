import { describe, expect, it } from 'vitest';
import { newRoomFile } from '../room/schema';
import { usedProducts } from '../room/usedProducts';
import { findLink, readLink, withLink } from './link';
import { listText, productList, roomsToList, usesAnything } from './productList';
import { productSchema, type Product } from './schema';

const product = (id: string, name: string, from = ''): Product => productSchema.parse({
  id, name, from, category: 'Seating', shape: 'box', widthMm: 500, depthMm: 500, heightMm: 500, createdAt: 'x', updatedAt: 'x',
});
const products = [product('sofa', 'Velvet Sofa', 'https://shop.example/sofa?tag=me-21'), product('lamp', 'lamp', 'IKEA'), product('paper', 'Leafy', 'www.walls.example/leafy'), product('old', 'Old chair', '')];

describe('PROD-06 product list with links', () => {
  it('PROD-06.2 lists each product once per room with how many, then finishes and curtains once however often they are used', () => {
    const list = productList([
      { folder: 'a', name: 'Living room', productIds: ['lamp', 'sofa', 'lamp', 'gone'], finishIds: ['paper', 'paper'], curtainIds: ['old'] },
      { folder: 'b', name: 'Hall', productIds: [] },
      { folder: 'c', name: 'Study', productIds: ['lamp'] },
    ], products);
    expect(list.map((r) => [r.name, r.rows.map((x) => [x.product.id, x.count])])).toEqual([
      ['Living room', [['lamp', 2], ['sofa', 1], ['paper', 1], ['old', 1]]],
      ['Study', [['lamp', 1]]],
    ]);
  });

  it('PROD-06.2 finds second tiles, part-of-a-wall finishes and every part of a curtain in a room', () => {
    const room = newRoomFile({ id: 'r', name: 'R', type: 'living', shape: { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 }, ceilingMm: 2400, wallThicknessMm: 100, createdAt: 'x' });
    expect(usesAnything(usedProducts(room))).toBe(false);
    const finish = { productId: 't1', design: 'straight' as const, direction: 'horizontal' as const, second: { productId: 't2', pattern: 'checker' as const } };
    const used = usedProducts({ ...room,
      finishes: { walls: {}, floor: finish, areas: [{ id: 'a', wall: 0, fromCornerMm: 0, fromFloorMm: 0, widthMm: 100, heightMm: 100, finish: { ...finish, productId: 't3', second: null } }] },
      curtains: { w: { fabricId: 'f', backFabricId: null, panels: 'pair', length: 'floor', lengthMm: null, tie: 'flowing', rodId: 'rod', endsId: 'ends', rodWidthMm: null, rodAboveMm: 150 } },
    });
    expect(used).toEqual({ productIds: [], finishIds: ['t1', 't2', 't3'], curtainIds: ['f', 'rod', 'ends'] });
    expect(usesAnything(used)).toBe(true);
  });

  it("PROD-06.3 finds the web address among other words, and never takes a shop's name for one", () => {
    expect(findLink('https://a.example/x?y=1&z=(2)')).toBe('https://a.example/x?y=1&z=(2)');
    expect(findLink('West Elm (www.westelm.example/chair).')).toBe('https://www.westelm.example/chair');
    expect(findLink('amzn.example/d/abc')).toBe('https://amzn.example/d/abc');
    for (const shop of ['', 'IKEA', 'Made.com', 'H.M', 'the shop, 3/4 High St', 'mum@home.example']) expect(findLink(shop), shop).toBeNull();
  });

  it('PROD-06.4 reads what is pasted, adding only a missing https://', () => {
    expect(readLink('  ')).toBe('');
    expect(readLink(' https://Shop.example/A?tag=ME-21#top ')).toBe('https://Shop.example/A?tag=ME-21#top');
    expect(readLink('made.com')).toBe('https://made.com');
    expect(readLink('Look at this lamp! https://shop.example/lamp')).toBe('https://shop.example/lamp');
    for (const bad of ['West Elm', 'lamp', 'https://', 'javascript:alert(1)', 'file:///c:/x']) expect(readLink(bad), bad).toBeNull();
  });

  it('PROD-06.4 puts the link in beside the shop name, swaps it, and takes it out again', () => {
    const once = withLink('West Elm', 'https://a.example/1');
    expect(once).toBe('West Elm https://a.example/1');
    expect(withLink(once, 'https://b.example/$&')).toBe('West Elm https://b.example/$&');
    expect(withLink(once, '')).toBe('West Elm');
    expect(withLink('', 'https://made.com')).toBe('https://made.com');
    expect(findLink(withLink('', 'https://made.com'))).toBe('https://made.com');
  });

  it('PROD-06.5 / 06.6 copies plain text: names as typed, links below, no link means name only, unticked left out', () => {
    const list = productList([{ folder: 'a', name: 'Living room', productIds: ['sofa', 'lamp', 'lamp'], finishIds: ['paper'] }, { folder: 'c', name: 'Study', productIds: ['lamp'] }], products);
    expect(listText(list, new Set())).toBe('Living room\n\nVelvet Sofa\nhttps://shop.example/sofa?tag=me-21\n\nlamp (x2)\n\nLeafy\nhttps://www.walls.example/leafy\n\n\nStudy\n\nlamp');
    expect(listText(list, new Set(['c/lamp', 'a/paper', 'a/sofa']))).toBe('Living room\n\nlamp (x2)');
    expect(listText(list, new Set(['a/sofa', 'a/lamp', 'a/paper', 'c/lamp']))).toBe('');
  });
});

describe('PROD-06.8 design options', () => {
  const rooms = [{ folder: 'living', name: 'living', productIds: ['grey sofa'], favourite: { productIds: ['green sofa'], finishIds: [], curtainIds: [] } }, { folder: 'bed', name: 'bed', productIds: ['bed'] }];
  it("PROD-06.8 this room lists the open option, the whole project each room's favourite", () => {
    expect(roomsToList(rooms, 'living').map((r) => r.productIds)).toEqual([['grey sofa']]);
    expect(roomsToList(rooms, null).map((r) => r.productIds)).toEqual([['green sofa'], ['bed']]);
  });
});
