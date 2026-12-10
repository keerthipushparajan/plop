import type { RoomSummary } from '../../core/room/schema';
import type { UnitSystem } from '../../core/settings';
import { PlanView } from '../../plan2d/PlanView';
import { CropMarks } from '../../ui/components/CropMarks';
import { ROOM_TYPE_NAMES } from '../room/strings';
import { projectStrings as t } from './strings';
import './room-card.css';

/** PROJ-06: a room's card shows a small floor plan, its type and floor area. */
export function RoomCard({ room, unitSystem, onOpen }: { room: RoomSummary; unitSystem: UnitSystem; onOpen: () => void }) {
  return (
    <button type="button" className="room-card" onClick={onOpen} aria-label={t.openRoom(room.name)} data-testid="room-card">
      <CropMarks />
      <span className="room-card__art"><PlanView shape={room.shape} unitSystem={unitSystem} lengths="none" thumbnail label="" /></span>
      <span className="room-card__info">
        <span className="room-card__name">{room.name}</span>
        <span className="label-caps">{ROOM_TYPE_NAMES[room.type]} · {t.area((room.areaMm2 / 1e6).toFixed(1))}</span>
      </span>
    </button>
  );
}
