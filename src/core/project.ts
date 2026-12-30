import { z } from 'zod';
import { paintPricesSchema, type PaintPrices } from './costs/paintPrice';
import { findCurrency } from './currencies';
import type { Money } from './money';
import { moneySchema } from './product/schema';
import { ratesSchema, type Rates } from './rates';
import { unitSystemSchema } from './settings';

// project.plop.json: one per project folder (spec 5a). schemaVersion goes up by one
// whenever this shape changes, with a migration (CLAUDE.md 7).
export const PROJECT_SCHEMA_VERSION = 3;
export const PROJECT_FILE = 'project.plop.json';
/** Standard subfolders every project gets (PROJ-01.1, spec 5a). */
export const PROJECT_SUBFOLDERS = ['rooms', 'deliverables', 'backups'] as const;

export const projectFileSchema = z.object({
  schemaVersion: z.literal(PROJECT_SCHEMA_VERSION),
  id: z.string().min(1),
  name: z.string().min(1),
  createdAt: z.string(),
  unitSystem: unitSystemSchema,
  currency: z.string().refine((c) => findCurrency(c) !== undefined, 'Unknown currency'),
  /** APP-05.3: exchange rates typed for this project, by the currency a price was typed in. */
  rates: ratesSchema,
  /** COST-02.1 (schema 3): what may be spent, or null for no budget. Kept as it was typed; shown in the project's currency. */
  budget: moneySchema.nullable().default(null),
  /** COST-01.5 (schema 3): what a tin of each paint holds and costs. */
  paintPrices: paintPricesSchema.default({}),
  /** Room folder names inside rooms/, in display order. Filled in by Phase 2. */
  rooms: z.array(z.string()),
  /** Colour used for the card's drawn room until the project has room photos. */
  cardColour: z.number().int().min(0),
});
export type ProjectFile = z.infer<typeof projectFileSchema>;

/** What Home needs to draw one card (APP-01, PROJ-02.3). */
export interface ProjectSummary {
  folder: string;
  name: string;
  rooms: number;
  lastOpenedAt: string;
  cardColour: number;
  /** APP-01.3: the folder has gone missing. */
  missing: boolean;
  /** PROJ-05.3: saved by a newer plop. than this one; shown but never changed. */
  tooNew: boolean;
  unitSystem: ProjectFile['unitSystem'];
  currency: string;
  rates: Rates;
  budget: Money | null;
  paintPrices: PaintPrices;
}

/** APP-05.1 / APP-05.3: what Project details can change. */
export type ProjectDetails = Pick<ProjectFile, 'unitSystem' | 'currency' | 'rates'>;
/** COST-01.5 / COST-02.1: what the cost sheet can change. */
export type ProjectCosts = Pick<ProjectFile, 'budget' | 'paintPrices'>;

export function newProjectFile(input: { id: string; name: string; createdAt: string; unitSystem: ProjectFile['unitSystem']; currency: string; cardColour: number }): ProjectFile {
  return { schemaVersion: PROJECT_SCHEMA_VERSION, rooms: [], rates: {}, budget: null, paintPrices: {}, ...input };
}

/** APP-01.2: newest opened first, then search by name (case and accents ignored). */
export function sortAndFilterProjects(projects: readonly ProjectSummary[], search: string): ProjectSummary[] {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  const query = fold(search.trim());
  return [...projects]
    .filter((p) => query === '' || fold(p.name).includes(query))
    .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));
}
