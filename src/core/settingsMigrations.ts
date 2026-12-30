// Upgrades settings saved by older versions of plop. (CLAUDE.md 7). Each step is a pure
// function from version N to N+1; they run in order, so any old file opens.

type Raw = Record<string, unknown>;

const steps: Record<number, (old: Raw) => Raw> = {
  // 1 -> 2: adds the Sounds switch (APP-10.2), on by default.
  1: (old) => ({ ...old, schemaVersion: 2, sounds: true }),
  // 2 -> 3: the rest of the Settings screen (APP-05), with today's defaults.
  2: (old) => ({ ...old, schemaVersion: 3, projectsFolder: null, walkwayMm: 900, wallThicknessMm: 100, renderQuality: 'good' }),
  // 3 -> 4: feng shui and vastu hints (HARM-01.2), off until switched on.
  3: (old) => ({ ...old, schemaVersion: 4, harmonyHints: false, harmonyFrom: 'both' }),
};

/** Returns the settings upgraded to the newest shape. Anything unrecognised is returned as is. */
export function upgradeSettings(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let current = raw as Raw;
  while (typeof current.schemaVersion === 'number' && steps[current.schemaVersion]) {
    current = steps[current.schemaVersion]!(current);
  }
  return current;
}
