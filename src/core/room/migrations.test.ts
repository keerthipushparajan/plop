import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { roomVersion, upgradeRoom } from './migrations';
import { firstOption, ROOM_SCHEMA_VERSION, roomFileSchema } from './schema';

/** Doors from before schema 12 open as solid ones (OPEN-01.3). */
const solidDoors = (old: { openings: object[] }) => old.openings.map((o) => ({ ...o, glass: false }));

describe('room file migrations (CLAUDE.md 7)', () => {
  it('PROJ-05.2 a room saved by 0.4.0 to 0.10.0 (schema 1) opens, with no products and nothing else changed', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v1.json'), 'utf8'));
    expect(roomVersion(old)).toBe(1);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.products).toEqual([]);
    expect(room.openings).toEqual(solidDoors(old));
    expect(room.sockets).toEqual(old.sockets);
    expect(room.photos).toEqual(old.photos);
  });

  it('PROJ-05.2 a room saved by 0.11.0 (schema 2) opens with its products, none of their warnings dismissed', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v2.json'), 'utf8'));
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.products).toEqual([{ ...old.products[0], dismissed: [], mount: 'floor' }]);
  });

  it('PROJ-05.2 a room saved by 0.12.0 to 0.15.1 (schema 3) opens; a wall-by-wall room has no open side', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v3.json'), 'utf8'));
    expect(roomVersion(old)).toBe(3);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.shape).toEqual({ ...old.shape, openSide: false });
    expect(room.products).toEqual(old.products.map((p: object) => ({ ...p, mount: 'floor' })));
  });

  it('PLACE-05 a room saved by 0.16.0 to 0.18.0 (schema 4) opens; its products stand on the floor', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v4.json'), 'utf8'));
    expect(roomVersion(old)).toBe(4);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.shape).toEqual(old.shape);
    expect(room.products.length).toBeGreaterThan(0);
    expect(room.products.every((p) => p.mount === 'floor')).toBe(true);
  });

  it('FIN-01 a room saved by 0.19.0 to 0.23.0 (schema 5) opens with no paint, everything else unchanged', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v5.json'), 'utf8'));
    expect(roomVersion(old)).toBe(5);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.paint).toEqual({ walls: {} });
    expect(room.openings).toEqual(solidDoors(old));
    expect(room.products).toEqual(old.products);
  });

  it('LIGHT-02.3 a room saved by 0.24.0 to 0.24.1 (schema 6) opens with its paint, facing not set, lights with their first bulb', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v6.json'), 'utf8'));
    expect(roomVersion(old)).toBe(6);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.wallAFacesDeg).toBeNull();
    expect(room.paint).toEqual(old.paint);
    expect(room.products).toEqual(old.products);
    expect(room.products.every((p) => p.light === undefined)).toBe(true);
  });

  it('FIN-04.1 a room saved by 0.25.0 (schema 7) opens with no wallpaper, tiles or wood, its paint, facing and lights kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v7.json'), 'utf8'));
    expect(roomVersion(old)).toBe(7);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.finishes).toEqual({ walls: {}, areas: [] });
    expect(room.paint).toEqual(old.paint);
    expect(room.wallAFacesDeg).toBe(90);
    expect(room.products).toEqual(old.products);
  });

  it('FIN-09 a room saved by 0.26.0 (schema 8) opens with no curtains, its wallpaper, tiles and wood kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v8.json'), 'utf8'));
    expect(roomVersion(old)).toBe(8);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.curtains).toEqual({});
    expect(room.finishes.walls['1']).toEqual({ ...old.finishes.walls['1'], second: null });
    expect(room.finishes.floor).toEqual({ ...old.finishes.floor, second: null });
    expect(room.paint).toEqual(old.paint);
    expect(room.openings).toEqual(solidDoors(old));
  });

  it('FIN-05 a room saved by 0.27.0 (schema 9) opens with no wall areas and one tile per finish, its curtains kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v9.json'), 'utf8'));
    expect(roomVersion(old)).toBe(9);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.finishes.areas).toEqual([]);
    expect(room.finishes.walls['1']).toEqual({ productId: 'tile-1', design: 'herringbone', direction: 'vertical', second: null });
    expect(room.finishes.floor?.second).toBeNull();
    expect(room.curtains).toEqual(old.curtains);
    expect(room.paint).toEqual(old.paint);
  });

  it('PLACE-11.2 a room saved by 0.28.0 (schema 10) opens with no flowers, everything else kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v10.json'), 'utf8'));
    expect(roomVersion(old)).toBe(10);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION, openings: old.openings.map((o: object) => ({ ...o, glass: false })), options: firstOption() });
    expect(room.products.every((p) => p.flowers === undefined)).toBe(true);
  });

  it('FIX-01.3 a room saved by 0.29.0 or 0.30.0 (schema 11) opens with its beam against the wall and solid doors, everything else kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v11.json'), 'utf8'));
    expect(roomVersion(old)).toBe(11);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION, fixed: [{ ...old.fixed[0], outMm: 0 }], openings: [{ ...old.openings[0], glass: false }], options: firstOption() });
    expect(room.products[0]!.flowers?.kind).toBe('tulips');
  });

  it('OPT-01.4 a room saved by 0.31.0 to 0.41.0 (schema 12) opens with one design option holding everything it had', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v12.json'), 'utf8'));
    expect(roomVersion(old)).toBe(12);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION, options: firstOption() });
    expect(room.options).toEqual({ openId: 'first', favouriteId: 'first', list: [{ id: 'first', name: 'option a', design: null }] });
  });

  it('PHOTO-01.4 a room saved by 0.42.0 (schema 13) opens with its photos kept and none of them marked', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v13.json'), 'utf8'));
    expect(roomVersion(old)).toBe(13);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(room.photos).toEqual([{ file: 'photos/from-the-hall.jpg' }]);
  });

  it('PHOTO-01.4 the corners marked on a photo are saved with the room and come back the same', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v13.json'), 'utf8'));
    const match = { facing: 1, marks: [{ spot: 'corner:1:floor', x: 0.25, y: 0.7 }], skipped: ['corner:1:ceiling'], step: 'framing' as const, frame: [[0, 0], [1, 0], [0.5, 1]] };
    const saved = JSON.parse(JSON.stringify({ ...(upgradeRoom(old) as object), photos: [{ file: 'photos/from-the-hall.jpg', match }] }));
    expect(roomFileSchema.parse(saved).photos[0]!.match).toEqual({ ...match, empty: null });
  });

  it('PHOTO-03.6 a room saved by 0.43.0 (schema 14) opens with its marks kept and nothing cleared', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v14.json'), 'utf8'));
    expect(roomVersion(old)).toBe(14);
    const room = roomFileSchema.parse(upgradeRoom(old));
    expect(room).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION, photos: [{ ...old.photos[0], match: { ...old.photos[0].match, empty: null } }, old.photos[1]] });
  });

  it('PHOTO-03.6 what was painted over, or how a copy lines up, is saved with the room', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/rooms/room-v14.json'), 'utf8')), match = old.photos[0].match;
    for (const empty of [{ way: 'clear', strokes: [{ rub: false, size: 0.13, points: [[0.2, 0.3], [0.25, 0.3]] }] }, { way: 'copy', file: 'photos/emptied.png', by: [1.05, 0, -0.02, 0, 1, 0] }]) {
      const saved = JSON.parse(JSON.stringify({ ...(upgradeRoom(old) as object), photos: [{ file: 'photos/from-the-hall.jpg', match: { ...match, empty } }] }));
      expect(roomFileSchema.parse(saved).photos[0]!.match!.empty).toEqual(empty);
    }
  });

  it('PROJ-05.3 a room from a newer plop. is left alone (and fails to parse, so it is never overwritten)', () => {
    const newer = { schemaVersion: 99, name: 'x' };
    expect(upgradeRoom(newer)).toBe(newer);
    expect(roomFileSchema.safeParse(newer).success).toBe(false);
  });
});
