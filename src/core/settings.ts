import { z } from 'zod';
import { CURRENCY_BY_COUNTRY, findCurrency } from './currencies';
import { TRADITIONS } from './room/harmony';
import { upgradeSettings } from './settingsMigrations';

// App-wide settings (APP-05). Saved as settings.json in the computer's app-data folder,
// not inside any project. schemaVersion goes up whenever the saved shape changes.

export const SETTINGS_SCHEMA_VERSION = 4;

export const unitSystemSchema = z.enum(['metric', 'imperial']);
export type UnitSystem = z.infer<typeof unitSystemSchema>;

export const settingsSchema = z.object({
  schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
  welcomeDone: z.boolean(),
  unitSystem: unitSystemSchema,
  currency: z.string().refine((code) => findCurrency(code) !== undefined, 'Unknown currency'),
  /** APP-10.2: very subtle sound effects, on by default. */
  sounds: z.boolean(),
  /** APP-05: where new projects go. null means Documents/PLOP Projects. */
  projectsFolder: z.string().min(1).nullable(),
  /** FIT-02.1: narrowest comfortable walkway, in mm. */
  walkwayMm: z.number().min(300).max(3000),
  /** ROOM-01..03: wall thickness new rooms start with, in mm. */
  wallThicknessMm: z.number().min(10).max(1000),
  /** REND-02: how fine high-quality renders are. */
  renderQuality: z.enum(['draft', 'good', 'best']),
  /** HARM-01.2: feng shui and vastu hints, off by default, and which of the two. */
  harmonyHints: z.boolean(),
  harmonyFrom: z.enum(TRADITIONS),
});
export type Settings = z.infer<typeof settingsSchema>;

export const SETTINGS_DEFAULTS = {
  sounds: true,
  projectsFolder: null,
  walkwayMm: 900,
  wallThicknessMm: 100,
  renderQuality: 'good',
  harmonyHints: false,
  harmonyFrom: 'both',
} as const satisfies Partial<Settings>;
/** Limits shown to people when a typed value is out of range. */
export const SETTINGS_LIMITS = { walkwayMm: [300, 3000], wallThicknessMm: [10, 1000] } as const;

// The only countries that measure rooms in feet and inches day to day.
const IMPERIAL_COUNTRIES = new Set(['US', 'LR', 'MM']);
const FALLBACK_CURRENCY = 'USD';

/**
 * APP-05.4: first-launch choices guessed from the computer's region (a two-letter country
 * code such as "IN"). Unknown or empty regions get metric and US dollars.
 */
export function defaultsForRegion(countryCode: string | null | undefined): Pick<Settings, 'unitSystem' | 'currency'> {
  const country = (countryCode ?? '').trim().toUpperCase();
  return {
    unitSystem: IMPERIAL_COUNTRIES.has(country) ? 'imperial' : 'metric',
    currency: CURRENCY_BY_COUNTRY[country] ?? FALLBACK_CURRENCY,
  };
}

export function firstLaunchSettings(countryCode: string | null | undefined): Settings {
  return { schemaVersion: SETTINGS_SCHEMA_VERSION, welcomeDone: false, ...SETTINGS_DEFAULTS, ...defaultsForRegion(countryCode) };
}

/**
 * Reads settings that came from disk. Anything unreadable falls back to first-launch
 * settings, so a damaged settings file never stops plop. from opening.
 */
export function parseSettings(raw: unknown, countryCode: string | null | undefined): Settings {
  const parsed = settingsSchema.safeParse(upgradeSettings(raw));
  return parsed.success ? parsed.data : firstLaunchSettings(countryCode);
}
