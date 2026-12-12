// Upgrades room files saved by older versions of plop. (CLAUDE.md 7). Each step is a pure
// function from version N to N+1; they run in order, so a room from any old version opens.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: rooms can hold products from the library (PLACE-01). Old rooms have none.
  1: (old) => ({ ...old, schemaVersion: 2, products: [] }),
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
