import type { WallArea } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { LengthField } from '../../../ui/components/LengthField';
import { finishStrings as t } from './strings';

// FIN-05.4: the area's size and place on its wall, typed in any unit (the mockup's three boxes,
// plus From the left corner so a splashback can start part way along).

interface AreaFieldsProps {
  area: WallArea;
  wallLengthMm: number;
  ceilingMm: number;
  unitSystem: UnitSystem;
  onChange: (area: WallArea) => void;
}

export function AreaFields({ area, wallLengthMm, ceilingMm, unitSystem, onChange }: AreaFieldsProps) {
  const len = (mm: number) => formatLength(mm, unitSystem);
  return (
    <div className="finish__area" data-testid="wall-area">
      <p className="finish__area-note">{t.areaNote(len(area.widthMm), len(area.heightMm), len(area.fromFloorMm), len(area.fromFloorMm + area.heightMm))}</p>
      <div className="finish__area-fields">
        <LengthField label={t.areaWidth} mm={area.widthMm} unitSystem={unitSystem} min={50} max={wallLengthMm} onChange={(mm) => onChange({ ...area, widthMm: mm })} />
        <LengthField label={t.areaHeight} mm={area.heightMm} unitSystem={unitSystem} min={50} max={ceilingMm} onChange={(mm) => onChange({ ...area, heightMm: mm })} />
        <LengthField label={t.areaFromFloor} mm={area.fromFloorMm} unitSystem={unitSystem} min={0} max={ceilingMm} onChange={(mm) => onChange({ ...area, fromFloorMm: mm })} />
        <LengthField label={t.areaFromLeft} mm={area.fromCornerMm} unitSystem={unitSystem} min={0} max={wallLengthMm} onChange={(mm) => onChange({ ...area, fromCornerMm: mm })} />
      </div>
    </div>
  );
}
