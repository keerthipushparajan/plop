import type { RoomFile, RoomSummary } from './schema';

/** Every library product a room uses: placed in it, on its surfaces (FIN-03) and in its curtains (FIN-09). */
export function usedProducts(room: Pick<RoomFile, 'products' | 'finishes' | 'curtains'>): Required<Pick<RoomSummary, 'productIds' | 'finishIds' | 'curtainIds'>> {
  const { walls, floor, ceiling, areas } = room.finishes;
  return {
    productIds: room.products.map((p) => p.productId),
    finishIds: [...Object.values(walls), floor, ceiling, ...areas.map((a) => a.finish)].flatMap((f) => (f ? [f.productId, ...(f.second ? [f.second.productId] : [])] : [])),
    curtainIds: Object.values(room.curtains).flatMap((c) => [c.fabricId, c.backFabricId, c.rodId, c.endsId].filter((id): id is string => !!id)),
  };
}
