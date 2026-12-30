import type { ReactNode } from 'react';
import type { Product, SampleKind } from '../../../core/product/schema';
import { wallLetter } from '../../../core/room/geometry';
import type { Curtain, RoomFile } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { Button } from '../../../ui/components/Button';
import { Fold } from '../../../ui/components/Fold';
import { Icon } from '../../../ui/components/Icon';
import { CurtainPanel } from '../finish/CurtainPanel';
import { finishStrings } from '../finish/strings';
import { sampleSwatch, type SampleLooks } from './look';
import { NowCard } from './NowCard';
import { toolStrings as t } from './strings';
import { WhereChips } from './Where';

interface CurtainOptionsProps extends SampleLooks {
  room: RoomFile;
  openingId: string | null;
  onOpening: (id: string) => void;
  nameOf: (openingId: string) => string;
  samples: readonly Product[];
  unitSystem: UnitSystem;
  onChange: (openingId: string, curtain: Curtain | undefined, label: string) => void;
  onTakenOff: () => void;
  onAddSample: (kind: SampleKind, openingId: string) => void;
  /** With nowhere to hang one, the way to add a window or door. */
  onAddOpening: () => void;
  /** The window's own measurements, folded away. */
  measurements: ReactNode;
}

// VIEW-06.3 / FIN-09.5: Curtains, with the same start as paint and wallpaper (FIN-10).
export function CurtainOptions({ room, openingId, onOpening, nameOf, byId, thumbs, samples, unitSystem, onChange, onTakenOff, onAddSample, onAddOpening, measurements }: CurtainOptionsProps) {
  const opening = room.openings.find((o) => o.id === openingId);
  const curtain = opening && room.curtains[opening.id];
  const name = opening ? nameOf(opening.id) : '';
  const what = `the ${name.toLowerCase()}`;
  return (
    <div className="tool-panel">
      <h2>{t.heading(t.tools.curtains)}</h2>
      {room.openings.length === 0 ? (
        <>
          <p className="room-screen__note">{t.noOpenings}</p>
          <Button icon={<Icon name="plus" />} onClick={onAddOpening}>{t.addOpening}</Button>
        </>
      ) : <WhereChips chosen={opening?.id ?? null} spots={room.openings.map((o) => ({ id: o.id, name: t.openingOn(nameOf(o.id), wallLetter(o.wall)), pick: () => onOpening(o.id) }))} />}
      {opening && (
        <>
          <NowCard what={what} lines={[curtain
            ? { id: 'curtain', name: byId.get(curtain.fabricId)?.name ?? '?', swatch: sampleSwatch(curtain.fabricId, { byId, thumbs }), onTakeOff: () => { onChange(opening.id, undefined, finishStrings.tookDown(what)); onTakenOff(); } }
            : { id: 'none', name: t.noCurtain, swatch: { background: 'var(--room-window)' } }]} />
          <CurtainPanel key={opening.id} opening={opening} ceilingMm={room.ceilingMm} curtain={curtain} what={what} byId={byId} samples={samples} thumbs={thumbs} unitSystem={unitSystem}
            onChange={(value, label) => onChange(opening.id, value, label)} onAddSample={(kind) => onAddSample(kind, opening.id)} />
          <Fold id="measurements" title={t.measurements(name)}>{measurements}</Fold>
        </>
      )}
    </div>
  );
}
