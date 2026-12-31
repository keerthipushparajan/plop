import { findLink } from './link';
import type { Product } from './schema';

// PROD-06: the products of one room, or of a whole project, as a list to copy as plain text.

/** YouTube's limit for a video description (support.google.com/youtube/answer/12948449). */
export const YOUTUBE_LIMIT = 5000;

/** What a room uses from the library: things placed in it, then its finishes and curtains. */
export interface UsedInRoom { name: string; folder: string; productIds: string[]; finishIds?: string[]; curtainIds?: string[] }
/** The favourite design option's things (OPT-01.5): what a whole-project list shows for a room. */
export interface RoomToList extends UsedInRoom { favourite?: Omit<UsedInRoom, 'name' | 'folder'> }
/** `count` is only for things you can count; a wallpaper on three walls is still one wallpaper. */
export interface ListRow { key: string; product: Product; count: number }
export interface ListRoom { folder: string; name: string; rows: ListRow[] }

export const usesAnything = (r: Omit<UsedInRoom, 'name' | 'folder'>): boolean => r.productIds.length + (r.finishIds?.length ?? 0) + (r.curtainIds?.length ?? 0) > 0;

/** PROD-06.8: this room lists the design option that's open; the whole project lists each room's favourite. */
export const roomsToList = (rooms: readonly RoomToList[], only: string | null): UsedInRoom[] =>
  (only === null ? rooms.map((r) => ({ ...r, ...r.favourite })) : rooms.filter((r) => r.folder === only));

/** PROD-06.2: each product once per room, in the order it was put in. Rooms with nothing are left out. */
export function productList(rooms: readonly UsedInRoom[], products: readonly Product[]): ListRoom[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return rooms.map((room) => {
    const counts = new Map<string, number>();
    for (const id of room.productIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const id of [...(room.finishIds ?? []), ...(room.curtainIds ?? [])]) if (!counts.has(id)) counts.set(id, 1);
    const rows = [...counts].flatMap(([id, count]) => { const product = byId.get(id); return product ? [{ key: `${room.folder}/${id}`, product, count }] : []; });
    return { folder: room.folder, name: room.name, rows };
  }).filter((r) => r.rows.length > 0);
}

/** PROD-06.6: a room's name, then each product with its link on the line below. */
export function listText(rooms: readonly ListRoom[], leftOut: ReadonlySet<string>, linkOf: (p: Product) => string | null = (p) => findLink(p.from)): string {
  return rooms.flatMap((room) => {
    const rows = room.rows.filter((r) => !leftOut.has(r.key));
    if (!rows.length) return [];
    return [[room.name, ...rows.map((r) => {
      const link = linkOf(r.product);
      return `${r.product.name}${r.count > 1 ? ` (x${r.count})` : ''}${link ? `\n${link}` : ''}`;
    })].join('\n\n')];
  }).join('\n\n\n');
}
