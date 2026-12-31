import { useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { openOption } from '../../../core/room/options';
import { usedProducts } from '../../../core/room/usedProducts';
import type { RoomFile } from '../../../core/room/schema';
import type { TakePicture } from '../../../view3d/roomPicture';
import type { useLibrary } from '../products/useLibrary';

/**
 * COST-04.3: a picture of each design option from the view open in the room, drawn one after
 * another by that same view. Kept in memory only (APP-09). null: it couldn't be drawn.
 */
export function useOptionPictures(room: RoomFile, library: ReturnType<typeof useLibrary>, take: MutableRefObject<TakePicture | null>): Record<string, string | null> {
  const [pictures, setPictures] = useState<Record<string, string | null>>({});
  const { wantPictures, shown, finishes3D, curtains3D } = library;
  const rooms = useMemo(() => room.options.list.map((o) => ({ id: o.id, room: openOption(room, o.id) })), [room]);
  useEffect(() => {
    wantPictures(rooms.flatMap((r) => { const used = usedProducts(r.room); return [...used.productIds, ...used.finishIds, ...used.curtainIds].map((productId) => ({ productId })); }));
  }, [rooms, wantPictures]);
  // Runs again whenever another product photo has been read, so the last pictures have them all.
  useEffect(() => {
    let alive = true;
    void (async () => {
      for (const one of rooms) {
        const picture = await take.current?.({ ...one.room, finishLooks: finishes3D(one.room.finishes), curtainLooks: curtains3D(one.room.curtains) }, shown(one.room.products)).catch(() => null) ?? null;
        if (!alive) return;
        setPictures((now) => ({ ...now, [one.id]: picture }));
      }
    })();
    return () => { alive = false; };
  }, [rooms, shown, finishes3D, curtains3D, take]);
  return pictures;
}
