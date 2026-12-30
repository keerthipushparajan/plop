import { useState } from 'react';
import { findItem, type ItemRef } from '../../../core/room/items';
import type { FixedFeature, Opening, Socket } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { Button, PlusIcon } from '../../../ui/components/Button';
import { ItemFields, type ItemRoom } from './ItemFields';
import { FIXED_NAMES, itemName, OPENING_NAMES, SOCKET_ADD, itemStrings as t } from './strings';
import { newFixed, newOpening, newSocket } from '../../../core/room/items';
import { FIXED_KINDS, OPENING_KINDS, SOCKET_KINDS } from '../../../core/room/schema';
import { toolStrings } from '../tools/strings';
import '../tools/tools.css';
import { newItemId } from './ItemStep';
import './items.css';

type Item = Opening | FixedFeature | Socket;

interface ItemDetailsProps {
  room: ItemRoom;
  item: ItemRef;
  unitSystem: UnitSystem;
  onChange: (item: Item, label: string) => void;
  onRemove: (label: string) => void;
  /** Shown above its measurements (VIEW-06.3: Hang a curtain). */
  extra?: React.ReactNode;
  /** Inside another panel that already names it. */
  untitled?: boolean;
}

// The room screen's details panel for one item (VIEW-04.2): its measurements, then labelled
// buttons "Hide for now" and "Lock in place" / "Unlock to move", each with one line of explanation.
export function ItemDetails({ room, item: ref, unitSystem, onChange, onRemove, extra, untitled = false }: ItemDetailsProps) {
  const item = findItem(room, ref);
  if (!item) return null;
  const name = itemName(room, ref);
  return (
    <>
      {!untitled && <h2>{name}</h2>}
      {extra && <div>{extra}</div>}
      <ItemFields room={room} item={ref} unitSystem={unitSystem} onChange={onChange} />
      <div className="item-details__buttons">
        <div>
          <Button onClick={() => onChange({ ...item, hidden: !item.hidden }, item.hidden ? t.shown(name) : t.hidden(name))}>{item.hidden ? t.show : t.hide}</Button>
          <p className="item-fields__note">{t.hideNote}</p>
        </div>
        <div>
          <Button onClick={() => onChange({ ...item, locked: !item.locked }, item.locked ? t.unlocked(name) : t.locked(name))}>{item.locked ? t.unlock : t.lock}</Button>
          <p className="item-fields__note">{item.locked ? t.lockedNote : t.unlockedNote}</p>
        </div>
        <Button variant="quiet" onClick={() => onRemove(t.removed(name))}>{t.remove(name)}</Button>
      </div>
    </>
  );
}

interface AddItemsProps {
  room: ItemRoom;
  onAdd: (ref: ItemRef, next: Pick<ItemRoom, 'openings' | 'fixed' | 'sockets'>, label: string) => void;
}

/** ROOM-07.1: doors, windows, features and sockets can be added any time after the room is made. */
export function AddItems({ room, onAdd }: AddItemsProps) {
  // ROOM-07.3: the Doors and sockets tool: three plain choices.
  const [open, setOpen] = useState<string | null>(null);
  const id = newItemId;
  const groups = [
    { title: t.doorsTitle, ask: t.addOpening, buttons: OPENING_KINDS.map((k) => ({ label: OPENING_NAMES[k], make: () => { const o = newOpening(id(), k, room.shape, room); return { ref: { kind: 'opening' as const, id: o.id }, next: { ...room, openings: [...room.openings, o] } }; } })) },
    { title: t.fixedTitle, ask: t.addFixed, buttons: FIXED_KINDS.map((k) => ({ label: FIXED_NAMES[k], make: () => { const f = newFixed(id(), k, room.shape, room); return { ref: { kind: 'fixed' as const, id: f.id }, next: { ...room, fixed: [...room.fixed, f] } }; } })) },
    { title: t.socketsTitle, ask: t.addSocket, buttons: SOCKET_KINDS.map((k) => ({ label: SOCKET_ADD[k], make: () => { const s = newSocket(id(), k, room); return { ref: { kind: 'socket' as const, id: s.id }, next: { ...room, sockets: [...room.sockets, s] } }; } })) },
  ];
  return (
    <div className="item-add">
      <h2>{toolStrings.heading(toolStrings.tools.doors)}</h2>
      <p className="item-add__intro">{t.addTitle}</p>
      {/* Calm by default: three plain choices; the kinds show only for the one opened. */}
      {groups.map((g) => (
        <div key={g.title} className="item-add__group">
          <Button className="tool-step__wide" icon={<PlusIcon />} aria-expanded={open === g.title} onClick={() => setOpen(open === g.title ? null : g.title)}>{g.ask}</Button>
          {open === g.title && (
            <div className="item-step__adds" role="group" aria-label={g.title}>
              {g.buttons.map((b) => (
                <Button key={b.label} onClick={() => { const { ref, next } = b.make(); setOpen(null); onAdd(ref, next, t.added(itemName(next, ref))); }}>{b.label}</Button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
