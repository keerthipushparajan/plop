import { areaMm2, wallLetter, walls } from '../../../core/room/geometry';
import type { SurfaceTarget } from '../../../core/room/onSurface';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS } from '../../../core/room/rules';
import type { RoomFile } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { AngleField } from '../../../ui/components/AngleField';
import { Fold } from '../../../ui/components/Fold';
import { LengthField } from '../../../ui/components/LengthField';
import { shapeStrings } from '../shapeStrings';
import { addRoomStrings, roomStrings as t } from '../strings';
import { toolStrings } from './strings';

interface SurfaceMeasurementsProps {
  room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'wallThicknessMm'>;
  target: SurfaceTarget;
  unitSystem: UnitSystem;
  onWall: (index: number, mm: number) => void;
  onCorner: (index: number, deg: number) => void;
  onCeiling: (mm: number) => void;
}

// ROOM-07.1: a surface's measurements, folded away under its tool until opened.
export function SurfaceMeasurements({ room, target, unitSystem: units, onWall, onCorner, onCeiling }: SurfaceMeasurementsProps) {
  const ws = walls(room.shape);
  const height = <LengthField label={t.height} mm={room.ceilingMm} unitSystem={units} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} onChange={onCeiling} warn={(mm) => (unusualCeiling(mm) ? addRoomStrings.unusualCeiling : null)} />;
  if (target.kind === 'walls') return null;
  if (target.kind === 'floor') {
    return <Fold id="measurements" title={toolStrings.measurements(t.floor)}><p className="room-screen__fact"><span>{t.area}</span> <b>{(areaMm2(room.shape) / 1e6).toFixed(2)} m²</b></p></Fold>;
  }
  if (target.kind === 'ceiling') return <Fold id="measurements" title={toolStrings.measurements(t.ceiling)}>{height}<p className="room-screen__note">{t.ceilingNote}</p></Fold>;
  const wall = ws[target.index];
  if (!wall) return null;
  const { index } = target;
  return (
    <Fold id="measurements" title={toolStrings.measurements(t.wall(wallLetter(index)))}>
      <LengthField key={`w${index}`} label={t.length} mm={wall.lengthMm} unitSystem={units} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm}
        onChange={(mm) => onWall(index, mm)} warn={(mm) => (unusualWall(mm) ? addRoomStrings.unusualWall : null)} />
      {room.shape.kind === 'rectangle' && <p className="room-screen__note">{t.lengthNote}</p>}
      {room.shape.kind === 'l-shape' && <p className="room-screen__note">{shapeStrings.lNote}</p>}
      {room.shape.kind === 'walls' && (
        <>
          <AngleField key={`c${index}`} label={shapeStrings.corner(wallLetter((index + 1) % ws.length))} degrees={room.shape.walls[index]!.cornerDeg} onChange={(deg) => onCorner(index, deg)} />
          <p className="room-screen__note">{shapeStrings.wallsNote}</p>
        </>
      )}
      {height}
      <p className="room-screen__note">{t.thickness}: {t.thicknessNote(formatLength(room.wallThicknessMm, units))}</p>
    </Fold>
  );
}
