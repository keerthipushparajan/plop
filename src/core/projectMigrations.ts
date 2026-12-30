// Upgrades project files saved by older versions of plop. (CLAUDE.md 7), one version at a time.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: a project keeps the exchange rates typed for it (APP-05.3). Old projects have none.
  1: (old) => ({ ...old, schemaVersion: 2, rates: {} }),
  // 2 -> 3: a project can have a budget, and prices for its paints (COST-01.5, COST-02). Old projects have neither.
  2: (old) => ({ ...old, schemaVersion: 3, budget: null, paintPrices: {} }),
};

/** Returns the project upgraded to the newest shape. Anything unrecognised is returned as is. */
export function upgradeProject(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let current = raw as Raw;
  while (typeof current.schemaVersion === 'number' && steps[current.schemaVersion]) current = steps[current.schemaVersion]!(current);
  return current;
}

/** True for a project file that must be backed up before it is written in the newest shape. */
export function isOlderProject(text: string, newest: number): boolean {
  try {
    const v = (JSON.parse(text) as Raw).schemaVersion;
    return typeof v === 'number' && v < newest;
  } catch {
    return false;
  }
}
