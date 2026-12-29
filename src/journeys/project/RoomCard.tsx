import { useEffect, useRef, useState } from 'react';
import type { RoomSummary } from '../../core/room/schema';
import type { UnitSystem } from '../../core/settings';
import { PlanView } from '../../plan2d/PlanView';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { ROOM_TYPE_NAMES } from '../room/strings';
import { projectStrings as t } from './strings';
import './room-card.css';

export type RoomCardAction = 'open' | 'details' | 'rename' | 'duplicate' | 'bin';

interface RoomCardProps {
  room: RoomSummary;
  unitSystem: UnitSystem;
  onAction: (action: RoomCardAction, room: RoomSummary) => void;
}

/** PROJ-06: a room's card shows a small floor plan, its type and floor area. PROJ-06.4: its More menu. */
export function RoomCard({ room, unitSystem, onAction }: RoomCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    menu.current?.querySelector('button')?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && menu.current?.contains(e.target as Node)) return;
      setMenuOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', close); };
  }, [menuOpen]);

  const act = (action: RoomCardAction) => { setMenuOpen(false); onAction(action, room); };

  return (
    <article className="room-card" data-testid="room-card" data-name={room.name}>
      <CropMarks />
      <button type="button" className="room-card__open" onClick={() => act('open')} aria-label={t.openRoom(room.name)}>
        <span className="room-card__art"><PlanView shape={room.shape} unitSystem={unitSystem} lengths="none" thumbnail label="" /></span>
        <span className="room-card__info">
          <span className="room-card__name">{room.name}</span>
          <span className="label-caps">{ROOM_TYPE_NAMES[room.type]} · {t.area((room.areaMm2 / 1e6).toFixed(1))}</span>
        </span>
      </button>
      <div className="room-card__buttons">
        <Button className="room-card__go" aria-label={t.openButtonLabel(room.name)} onClick={() => act('open')}>{t.openButton}</Button>
        <Button aria-label={t.roomMore(room.name)} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>{t.more}</Button>
      </div>
      {menuOpen && (
        <div className="room-card__menu" role="menu" ref={menu}>
          <button type="button" role="menuitem" onClick={() => act('open')}>{t.roomEdit}</button>
          <button type="button" role="menuitem" onClick={() => act('details')}>{t.roomDetails}</button>
          <button type="button" role="menuitem" onClick={() => act('rename')}>{t.roomRename}</button>
          <button type="button" role="menuitem" onClick={() => act('duplicate')}>{t.roomDuplicate}</button>
          <button type="button" role="menuitem" className="room-card__danger" onClick={() => act('bin')}>{t.roomBin}</button>
        </div>
      )}
    </article>
  );
}
