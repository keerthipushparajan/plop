import { join } from 'node:path';
import { budgetIn, roomCosts } from '../../core/costs/costs';
import { findLink } from '../../core/product/link';
import type { ProjectSummary } from '../../core/project';
import { favouriteRoom, optionOf } from '../../core/room/options';
import type { RoomFile } from '../../core/room/schema';
import type { LibraryStore } from './libraryStore';
import type { RoomStore } from './roomStore';
import { costWorkbook, saveWorkbook, type CostWorkbook } from './costWorkbook';

export const DELIVERABLES = 'deliverables';

export interface CostFileSources {
  project: ProjectSummary;
  rooms: Pick<RoomStore, 'list' | 'load'>;
  library: Pick<LibraryStore, 'list'>;
  picture: (photo: string) => ReturnType<CostWorkbook['pictureOf']>;
  now: Date;
}

/**
 * COST-03.1: the cost sheet of one room (the option that is open) or, with null, of every room
 * (each one's favourite), worked out from what is saved, with the same sums as the screen.
 */
export async function saveCostFile({ project, rooms, library, picture, now }: CostFileSources, only: string | null): Promise<string> {
  const products = new Map((await library.list()).map((p) => [p.id, p]));
  const context = { products, currency: project.currency, rates: project.rates, paintPrices: project.paintPrices };
  const folders = only === null ? (await rooms.list(project.folder)).map((r) => r.folder) : [only];
  const files: RoomFile[] = [];
  for (const folder of folders) files.push(await rooms.load(project.folder, folder));
  const shown = only === null ? files.map(favouriteRoom) : files;
  const title = only === null ? project.name : shown[0]!.name;
  const bytes = await costWorkbook({
    title,
    day: now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase(),
    currency: project.currency,
    rooms: shown.map((r) => ({ name: r.name, option: optionOf(r, r.options.openId)?.name ?? '', costs: roomCosts(r, context) })),
    whole: only === null ? { budgetMinor: budgetIn(project.budget, project.currency, project.rates)?.minor ?? null } : null,
    pictureOf: (l) => (l.product?.photos.front ? picture(l.product.photos.front) : null),
    linkOf: (l) => (l.product ? findLink(l.product.from) : null),
  });
  return saveWorkbook(join(project.folder, DELIVERABLES), title, bytes);
}
