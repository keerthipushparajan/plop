import { wallLetter, walls } from '../../../core/room/geometry';
import type { SurfaceTarget } from '../../../core/room/onSurface';
import type { RoomShape } from '../../../core/room/schema';
import { roomStrings } from '../strings';
import { toolStrings as t } from './strings';
import { takes, type SurfaceTool } from './tools';
import './tools.css';

interface WhereProps {
  shape: RoomShape;
  tool: SurfaceTool;
  target: SurfaceTarget | null;
  onTarget: (target: SurfaceTarget) => void;
}

// FIN-10.1: "Where?" starts every paint, wallpaper and tile panel.
export function Where({ shape, tool, target, onTarget }: WhereProps) {
  const spots: { target: SurfaceTarget; name: string }[] = [
    ...walls(shape).map((w) => ({ target: { kind: 'wall' as const, index: w.index }, name: roomStrings.wall(wallLetter(w.index)) })),
    { target: { kind: 'walls' as const }, name: t.allWalls },
    { target: { kind: 'floor' as const }, name: roomStrings.floor },
    { target: { kind: 'ceiling' as const }, name: roomStrings.ceiling },
  ].filter((s) => takes(tool, s.target));
  return (
    <WhereChips chosen={target ? JSON.stringify(target) : null} spots={spots.map((s) => ({ id: JSON.stringify(s.target), name: s.name, pick: () => onTarget(s.target) }))} />
  );
}

export function WhereChips({ spots, chosen }: { spots: { id: string; name: string; pick: () => void }[]; chosen: string | null }) {
  return (
    <section className="tool-step">
      <h3>{t.where}</h3>
      <div className="paint__chips" role="group" aria-label={t.where}>
        {spots.map((s) => <button key={s.id} type="button" className="paint__chip" aria-pressed={chosen === s.id} onClick={s.pick}>{s.name}</button>)}
      </div>
      {!chosen && <p className="room-screen__note">{t.pickOne}</p>}
    </section>
  );
}
