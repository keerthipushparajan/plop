// Upgrades library files saved by older versions of plop. (CLAUDE.md 7). Each step is a pure
// function from version N to N+1; they run in order, so a library from any old version opens.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: products can keep cartoon colours picked by hand (VIEW-05.12). Old ones have none.
  1: (old) => ({ ...old, schemaVersion: 2, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, colours: {} })) }),
  // 2 -> 3: the library keeps the user's own categories (PROD-02.7). Old ones have none.
  2: (old) => ({ ...old, schemaVersion: 3, categories: [] }),
  // 3 -> 4: products can keep Tidy the cut-out steps for their photos (PROD-02.9). Old ones have none.
  3: (old) => ({ ...old, schemaVersion: 4, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, cutouts: {} })) }),
  // 4 -> 5: the library keeps favourite paint colours (FIN-01.2). Old ones have none.
  4: (old) => ({ ...old, schemaVersion: 5, paintFavourites: [] }),
  // 5 -> 6: products can be finish or curtain samples (FIN-03). Old ones are all furniture and decor.
  5: (old) => ({ ...old, schemaVersion: 6, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, sample: null })) }),
  // 6 -> 7: L-shaped sofas keep their own measurements (VIEW-05.19). Old products have none.
  6: (old) => ({ ...old, schemaVersion: 7, products: (Array.isArray(old.products) ? old.products : []).map((p: Raw) => ({ ...p, corner: null })) }),
};

/** Returns the library upgraded to the newest shape. Anything unrecognised is returned as is. */
export function upgradeLibrary(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let current = raw as Raw;
  while (typeof current.schemaVersion === 'number' && steps[current.schemaVersion]) current = steps[current.schemaVersion]!(current);
  return current;
}
