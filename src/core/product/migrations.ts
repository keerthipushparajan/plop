// Upgrades library files saved by older versions of plop. (CLAUDE.md 7). Each step is a pure
// function from version N to N+1; they run in order, so a library from any old version opens.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: products can keep cartoon colours picked by hand (VIEW-05.12). Old ones have none.
  1: (old) => ({ ...old, schemaVersion: 2, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, colours: {} })) }),
  // 2 -> 3: the library keeps the user's own categories (PROD-02.7). Old ones have none.
  2: (old) => ({ ...old, schemaVersion: 3, categories: [] }),
};

/** Returns the library upgraded to the newest shape. Anything unrecognised is returned as is. */
export function upgradeLibrary(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let current = raw as Raw;
  while (typeof current.schemaVersion === 'number' && steps[current.schemaVersion]) current = steps[current.schemaVersion]!(current);
  return current;
}
