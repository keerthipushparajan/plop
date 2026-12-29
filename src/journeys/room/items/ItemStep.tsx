import { toolStrings } from '../tools/strings';
import { wallLetter } from '../../../core/room/geometry';
import { newFixed, newOpening, newSocket, type ItemKind, type ItemRef } from '../../../core/room/items';
import { FIXED_KINDS, OPENING_KINDS, SOCKET_KINDS } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { Button, PlusIcon } from '../../../ui/components/Button';
import { ItemFields, type ItemRoom } from './ItemFields';
import { FIXED_NAMES, itemName, OPENING_NAMES, SOCKET_ADD, itemStrings as t } from './strings';
import './items.css';

interface ItemStepProps<R extends ItemRoom> {
  kind: ItemKind;
  room: R;
  unitSystem: UnitSystem;
  selected: ItemRef | null;
  /** ROOM-08.7: a wall clicked in the preview before adding anything; the next thing starts there. */
  pickedWall?: number | null;
  onSelect: (ref: ItemRef | null) => void;
  onRoomChange: (room: R) => void;
}

/** Item ids only need to be unique inside one room. */
export const newItemId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// One add-a-room step (J3 steps 3, 4 and 5): a card per door, window, feature or socket,
// with its measurements, and buttons to add more. Everything here can be skipped (ROOM-00.1).
export function ItemStep<R extends ItemRoom>({ kind, room, unitSystem, selected, pickedWall = null, onSelect, onRoomChange }: ItemStepProps<R>) {
  const on = pickedWall ?? undefined;
  const list: { id: string }[] = kind === 'opening' ? room.openings : kind === 'fixed' ? room.fixed : room.sockets;
  const title = kind === 'opening' ? t.doorsTitle : kind === 'fixed' ? t.fixedTitle : t.socketsTitle;
  const lede = kind === 'opening' ? t.doorsLede : kind === 'fixed' ? t.fixedLede : t.socketsLede;
  const adds: { key: string; label: string; add: () => void }[] =
    kind === 'opening' ? OPENING_KINDS.map((k) => ({ key: k, label: OPENING_NAMES[k], add: () => push({ ...room, openings: [...room.openings, newOpening(newItemId(), k, room.shape, room, on)] }) }))
      : kind === 'fixed' ? FIXED_KINDS.map((k) => ({ key: k, label: FIXED_NAMES[k], add: () => push({ ...room, fixed: [...room.fixed, newFixed(newItemId(), k, room.shape, room, on)] }) }))
        : SOCKET_KINDS.map((k) => ({ key: k, label: SOCKET_ADD[k], add: () => push({ ...room, sockets: [...room.sockets, newSocket(newItemId(), k, room, on)] }) }));

  // A new item is selected, so it lights up in the preview.
  function push(next: R) {
    const added = (kind === 'opening' ? next.openings : kind === 'fixed' ? next.fixed : next.sockets).at(-1)!;
    onRoomChange(next);
    onSelect({ kind, id: added.id });
  }
  const remove = (id: string) => {
    if (kind === 'opening') onRoomChange({ ...room, openings: room.openings.filter((i) => i.id !== id) });
    else if (kind === 'fixed') onRoomChange({ ...room, fixed: room.fixed.filter((i) => i.id !== id) });
    else onRoomChange({ ...room, sockets: room.sockets.filter((i) => i.id !== id) });
    if (selected?.id === id) onSelect(null);
  };
  const replace = (changed: { id: string }) => {
    const swap = <T extends { id: string }>(items: T[]) => items.map((i) => (i.id === changed.id ? (changed as T) : i));
    if (kind === 'opening') onRoomChange({ ...room, openings: swap(room.openings) });
    else if (kind === 'fixed') onRoomChange({ ...room, fixed: swap(room.fixed) });
    else onRoomChange({ ...room, sockets: swap(room.sockets) });
  };

  return (
    <>
      <h2>{toolStrings.heading(title)}</h2>
      <p className="add-room__lede">{lede}</p>
      {kind === 'socket' && room.type === 'kitchen' && <p className="add-room__hint">{t.kitchenSockets}</p>}
      {list.length === 0 && <p className="item-step__none">{t.none}</p>}
      {list.map((i) => {
        const ref = { kind, id: i.id };
        const name = itemName(room, ref);
        const isSel = selected?.kind === kind && selected.id === i.id;
        return (
          <section key={i.id} className={`item-card${isSel ? ' is-selected' : ''}`} aria-label={name} data-testid="item-card"
            onFocusCapture={() => { if (!isSel) onSelect(ref); }}
            // Enter confirms a measurement here; it must not jump to the next step.
            onKeyDown={(e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
            <header className="item-card__head">
              <h3>{name}</h3>
              <button type="button" className="item-card__remove" aria-label={t.remove(name)} onClick={() => remove(i.id)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </header>
            <ItemFields room={room} item={ref} unitSystem={unitSystem} onChange={(changed) => replace(changed)} />
          </section>
        );
      })}
      {pickedWall !== null && <p className="item-fields__note" role="status">{t.nextWall(wallLetter(pickedWall))}</p>}
      <div className="item-step__adds" role="group" aria-label={title}>
        {adds.map((a) => <Button key={a.key} icon={<PlusIcon />} onClick={a.add}>{a.label}</Button>)}
      </div>
    </>
  );
}
