// Upgrades room files saved by older versions of plop. (CLAUDE.md 7). Each step is a pure
// function from version N to N+1; they run in order, so a room from any old version opens.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: rooms can hold products from the library (PLACE-01). Old rooms have none.
  1: (old) => ({ ...old, schemaVersion: 2, products: [] }),
  // 2 -> 3: each placed product remembers the fit warnings the person dismissed (FIT).
  2: (old) => ({ ...old, schemaVersion: 3, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, dismissed: [] })) }),
  // 3 -> 4: a wall-by-wall room can have an open side (ROOM-03.7). Old rooms are all closed.
  3: (old) => {
    const shape = old.shape as Raw | undefined;
    return { ...old, schemaVersion: 4, ...(shape?.kind === 'walls' ? { shape: { ...shape, openSide: false } } : {}) };
  },
  // 4 -> 5: products can hang on a wall or from the ceiling (PLACE-05). Old ones all stand on the floor.
  4: (old) => ({ ...old, schemaVersion: 5, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, mount: 'floor' })) }),
  // 5 -> 6: walls, floor and ceiling can be painted (FIN-01). Old rooms have no paint.
  5: (old) => ({ ...old, schemaVersion: 6, paint: { walls: {} } }),
  // 6 -> 7: lights have their own bulb and rooms know which way they face (LIGHT-01, LIGHT-02).
  // Old lights keep the bulb a new light starts with; old rooms haven't said which way they face.
  6: (old) => ({ ...old, schemaVersion: 7, wallAFacesDeg: null }),
  // 7 -> 8: walls, floor and ceiling can have wallpaper, tiles or wood (FIN-03, FIN-04). Old rooms have none.
  7: (old) => ({ ...old, schemaVersion: 8, finishes: { walls: {} } }),
  // 8 -> 9: windows, doors and archways can have curtains (FIN-09). Old rooms have none.
  8: (old) => ({ ...old, schemaVersion: 9, curtains: {} }),
  // 9 -> 10: part of a wall can have its own finish (FIN-05), and a tile can share its design with a
  // second tile (FIN-04.3). Old rooms have no areas; their finishes use one product each.
  9: (old) => {
    const f = (typeof old.finishes === 'object' && old.finishes !== null ? old.finishes : { walls: {} }) as Raw;
    const one = (x: unknown) => (typeof x === 'object' && x !== null ? { ...(x as Raw), second: null } : x);
    const walls = Object.fromEntries(Object.entries((f.walls ?? {}) as Raw).map(([k, v]) => [k, one(v)]));
    return { ...old, schemaVersion: 10, finishes: { ...f, walls, ...(f.floor ? { floor: one(f.floor) } : {}), ...(f.ceiling ? { ceiling: one(f.ceiling) } : {}), areas: [] } };
  },
  // 10 -> 11: a placed vase can hold flowers (PLACE-11). Old vases have none.
  10: (old) => ({ ...old, schemaVersion: 11 }),
  // 11 -> 12: a beam can hang away from its wall (FIX-01.3) and a door can be glass (OPEN-01.3).
  // Old beams are against their wall and old doors are solid.
  11: (old) => ({
    ...old, schemaVersion: 12,
    fixed: (Array.isArray(old.fixed) ? old.fixed : []).map((f: Raw) => ({ ...f, outMm: 0 })),
    openings: (Array.isArray(old.openings) ? old.openings : []).map((o: Raw) => ({ ...o, glass: false })),
  }),
  // 12 -> 13: a room can have several design options (OPT-01). An old room's design is its only one.
  12: (old) => ({ ...old, schemaVersion: 13, options: { openId: 'first', favouriteId: 'first', list: [{ id: 'first', name: 'option a', design: null }] } }),
  // 13 -> 14: a room photo can have its corners marked (PHOTO-01). Old photos have none marked.
  13: (old) => ({ ...old, schemaVersion: 14 }),
  // 14 -> 15: the things in a photo can be cleared out (PHOTO-03). Nothing is cleared in old ones.
  14: (old) => ({ ...old, schemaVersion: 15, photos: (Array.isArray(old.photos) ? old.photos : []).map((p: Raw) => (p.match ? { ...p, match: { ...(p.match as Raw), empty: null } } : p)) }),
};

/** The room's saved version, or null if it isn't a room file plop. understands. */
export function roomVersion(raw: unknown): number | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = (raw as Raw).schemaVersion;
  return typeof v === 'number' ? v : null;
}

/** Returns the room upgraded to the newest shape. Anything unrecognised is returned as is. */
export function upgradeRoom(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let current = raw as Raw;
  while (typeof current.schemaVersion === 'number' && steps[current.schemaVersion]) current = steps[current.schemaVersion]!(current);
  return current;
}
