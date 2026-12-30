import type { RoomDesign, RoomFile, RoomOption, RoomSummary } from './schema';

// OPT-01: design options, versions of one room that share its walls, doors, windows, fixed
// features, sockets and photos. The open option's design is the room's own (see roomOptionSchema).
// Every function here returns a new room, so each one can be a command (CLAUDE.md 5.4).

export const MAX_OPTION_NAME = 40;

const designOf = (r: RoomDesign): RoomDesign => ({ products: r.products, paint: r.paint, finishes: r.finishes, curtains: r.curtains });
export const optionOf = (room: RoomFile, id: string): RoomOption | undefined => room.options.list.find((o) => o.id === id);
export const isFavouriteOpen = (room: RoomFile): boolean => room.options.openId === room.options.favouriteId;

/** The room as it looks with this option open. */
export function openOption(room: RoomFile, id: string): RoomFile {
  const { options } = room;
  const next = optionOf(room, id);
  if (!next?.design || id === options.openId) return room;
  const list = options.list.map((o) => (o.id === id ? { ...o, design: null } : o.id === options.openId ? { ...o, design: designOf(room) } : o));
  return { ...room, ...next.design, options: { ...options, openId: id, list } };
}

/** OPT-01.5: the room as it counts in the project's total. */
export const favouriteRoom = (room: RoomFile): RoomFile => openOption(room, room.options.favouriteId);

/** OPT-01.4: a copy of the open option, opened, right after it. */
export function addOption(room: RoomFile, id: string, name: string): RoomFile {
  const { options } = room;
  const at = options.list.findIndex((o) => o.id === options.openId);
  const list = options.list.map((o) => (o.id === options.openId ? { ...o, design: designOf(room) } : o));
  list.splice(at + 1, 0, { id, name, design: null });
  return { ...room, options: { ...options, openId: id, list } };
}

/** "option b", "option c"...: the first one not taken yet. */
export function nextOptionName(room: RoomFile): string {
  const taken = new Set(room.options.list.map((o) => o.name.toLowerCase()));
  for (let i = 0; i < 26; i++) { const name = `option ${String.fromCharCode(97 + i)}`; if (!taken.has(name)) return name; }
  return `option ${room.options.list.length + 1}`;
}

export function renameOption(room: RoomFile, id: string, typed: string): RoomFile {
  const name = typed.trim().slice(0, MAX_OPTION_NAME);
  return name ? { ...room, options: { ...room.options, list: room.options.list.map((o) => (o.id === id ? { ...o, name } : o)) } } : room;
}

export function setFavourite(room: RoomFile, id: string): RoomFile {
  return optionOf(room, id) ? { ...room, options: { ...room.options, favouriteId: id } } : room;
}

/**
 * Takes an option away. If it was open, the favourite opens (or its neighbour, when it was the
 * favourite itself); if it was the favourite, the option then open becomes it. The last one stays.
 */
export function removeOption(room: RoomFile, id: string): RoomFile {
  const { list, openId, favouriteId } = room.options;
  const at = list.findIndex((o) => o.id === id);
  if (at < 0 || list.length < 2) return room;
  const next = id !== openId ? openId : favouriteId !== id ? favouriteId : (list[at - 1] ?? list[at + 1])!.id;
  const opened = openOption(room, next);
  return { ...opened, options: { openId: next, favouriteId: favouriteId === id ? next : favouriteId, list: opened.options.list.filter((o) => o.id !== id) } };
}

/** Every library product a design uses: placed ones, samples on its surfaces, and its curtains' parts. */
export function designProducts(d: RoomDesign): Required<Pick<RoomSummary, 'productIds' | 'finishIds' | 'curtainIds'>> {
  return {
    productIds: d.products.map((p) => p.productId),
    // FIN-03: wallpaper, tiles and wood on its surfaces are library products it uses too.
    finishIds: [...Object.values(d.finishes.walls), d.finishes.floor, d.finishes.ceiling, ...d.finishes.areas.map((a) => a.finish)]
      .flatMap((f) => (f ? [f.productId, ...(f.second ? [f.second.productId] : [])] : [])),
    // APP-05.3: fabrics, rods and rod ends have prices too.
    curtainIds: Object.values(d.curtains).flatMap((c) => [c.fabricId, c.backFabricId, c.rodId, c.endsId].filter((x): x is string => !!x)),
  };
}

/** The same for the whole room, every design option included ("used in", and currencies to convert). */
export function usedIn(room: RoomFile): ReturnType<typeof designProducts> {
  const all = [designProducts(room), ...room.options.list.flatMap((o) => (o.design ? [designProducts(o.design)] : []))];
  return { productIds: all.flatMap((u) => u.productIds), finishIds: all.flatMap((u) => u.finishIds), curtainIds: all.flatMap((u) => u.curtainIds) };
}
