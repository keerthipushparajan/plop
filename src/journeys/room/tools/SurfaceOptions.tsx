import { paintNameShown } from '../../../core/room/readyColours';
import type { ReactNode } from 'react';
import type { Command } from '../../../core/history';
import type { Product, SampleKind } from '../../../core/product/schema';
import { fitArea, intoArea, spreadArea, withArea } from '../../../core/room/finishArea';
import { walls } from '../../../core/room/geometry';
import { onTarget, paintOver, putFinish, repaint, takeOff, targetAreaMm2, type Layer, type SurfaceTarget } from '../../../core/room/onSurface';
import type { RoomFile } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { FinishPanel } from '../finish/FinishPanel';
import { finishStrings } from '../finish/strings';
import { inColour, PaintPanel } from '../paint/PaintPanel';
import { paintStrings } from '../paint/strings';
import { bareColour, sampleSwatch, type SampleLooks } from './look';
import { NowCard, type NowLine } from './NowCard';
import { toolStrings as t } from './strings';
import type { SurfaceTool } from './tools';
import { Where } from './Where';

interface SurfaceOptionsProps extends SampleLooks {
  tool: SurfaceTool;
  /** The room as it shows (while something is dragged, where it is going). */
  room: RoomFile;
  target: SurfaceTarget | null;
  onTarget: (target: SurfaceTarget) => void;
  /** "Wall A", "the floor", "all walls": how the target is named in sentences. */
  what: string;
  samples: readonly Product[];
  unitSystem: UnitSystem;
  doCommand: (command: Command<RoomFile>) => void;
  say: (text: string) => void;
  onCompare: () => void;
  onAddSample: (kind: SampleKind, forSecond: boolean) => void;
  measurements: ReactNode;
}

// VIEW-06: the panel for Paint, Wallpaper, and Tiles and wood. All three start with Where and
// what's on it now (FIN-10), then the tool's own options.
export function SurfaceOptions(props: SurfaceOptionsProps) {
  const { tool, room, target, onTarget: choose, measurements } = props;
  return (
    <div className="tool-panel">
      <h2>{t.heading(t.tools[tool])}</h2>
      <Where shape={room.shape} tool={tool} target={target} onTarget={choose} />
      {target && <Chosen {...props} target={target} />}
      {target && measurements}
    </div>
  );
}

function Chosen({ tool, room, target, what, byId, thumbs, samples, unitSystem, doCommand, say, onCompare, onAddSample }: SurfaceOptionsProps & { target: SurfaceTarget }) {
  const on = onTarget(room, target);
  const isWall = target.kind === 'wall';
  const wall = isWall ? target.index : null;
  const nameOf = (productId: string) => byId.get(productId)?.name ?? '?';
  const off = (layer: Layer) => () => {
    doCommand({ label: layer === 'paint' ? paintStrings.unpainted(what) : layer === 'part' ? finishStrings.areaRemoved(what) : finishStrings.takenOff(what), apply: (r) => takeOff(r, target, layer) });
    say(t.takenOff);
  };

  const lines: NowLine[] = [];
  if (!on) lines.push({ id: 'mixed', name: t.different });
  else {
    const { cover, part, paint } = on;
    if (part) lines.push({ id: 'part', name: nameOf(part.finish.productId), note: t.partOfWall, swatch: sampleSwatch(part.finish.productId, { byId, thumbs }), onTakeOff: off('part') });
    if (cover) lines.push({ id: 'cover', name: nameOf(cover.productId), note: paint ? t.coversPaint : undefined, swatch: sampleSwatch(cover.productId, { byId, thumbs }), onTakeOff: off('cover') });
    else if (paint) {
      const finish = paintStrings.finishes[paint.finish];
      lines.push({ id: 'paint', name: paintNameShown(paint) || paint.hex, note: part ? t.restOfWall(finish) : t.paintNote(finish), swatch: { background: paint.hex }, onTakeOff: off('paint') });
    }
    if (!lines.length) lines.push({ id: 'bare', name: t.nothing, swatch: { background: bareColour(target.kind) } });
  }

  // FIN-01.7: painting a surface that is covered takes the covering off, and says so.
  const paintIt = (hex: string, name: string) => {
    doCommand({ label: target.kind === 'walls' ? paintStrings.paintedAll : paintStrings.painted(what), apply: (r) => paintOver(r, target, (now) => inColour(now, hex, name)) });
    if (on?.cover) say(paintStrings.uncovered(nameOf(on.cover.productId)));
  };

  return (
    <>
      <NowCard what={target.kind === 'walls' ? t.allTheWalls : what} lines={lines} />
      {tool === 'paint' ? (
        <PaintPanel paint={on && !on.cover ? on.paint : undefined} ownHex={bareColour(target.kind)} areaMm2={targetAreaMm2(room, target)} isWall={target.kind === 'wall' || target.kind === 'walls'}
          onColour={paintIt} onSaved={() => say(paintStrings.savedToast)}
          onChange={(change) => doCommand({ label: paintStrings.painted(what), apply: (r) => repaint(r, target, (now) => now && { ...now, ...change }) })}
          onAllWalls={isWall ? (paint) => { doCommand({ label: paintStrings.paintedAll, apply: (r) => paintOver(r, { kind: 'walls' }, () => ({ ...paint })) }); say(paintStrings.allWallsDone); } : undefined}
          onCompare={isWall ? () => { if (on?.cover) say(paintStrings.uncoverFirst); else onCompare(); } : undefined} />
      ) : (
        <FinishPanel room={room} target={target} what={what} tool={tool} finish={on?.part?.finish ?? on?.cover} area={on?.part} byId={byId} samples={samples} thumbs={thumbs} unitSystem={unitSystem}
          onChange={(value, label) => doCommand({ label, apply: (r) => putFinish(r, target, value) })}
          onPart={(value, label) => { const id = crypto.randomUUID(); if (wall !== null) doCommand({ label, apply: (r) => ({ ...r, finishes: intoArea(r.finishes, r, wall, value, id) }) }); }}
          onArea={(value, label) => doCommand({ label, apply: (r) => {
            const w = walls(r.shape).find((x) => x.index === value.wall);
            return w ? { ...r, finishes: withArea(r.finishes, w.index, fitArea(value, w.lengthMm, r.ceilingMm)) } : r;
          } })}
          onSpread={(label) => { if (wall !== null) doCommand({ label, apply: (r) => ({ ...r, finishes: spreadArea(r.finishes, wall) }) }); }}
          onAddSample={(kind, forSecond) => onAddSample(kind, !!forSecond)} />
      )}
    </>
  );
}
