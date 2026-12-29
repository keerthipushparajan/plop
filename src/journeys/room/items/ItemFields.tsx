import { useEffect, useId, useState } from 'react';
import { wallLetter, walls } from '../../../core/room/geometry';
import { centreBeam, placeColumn } from '../../../core/room/freeFixed';
import { fixedCentre, findItem, fixedHeights, moveToWall, openingProblem, type ItemRef } from '../../../core/room/items';
import { WALL_LIMITS } from '../../../core/room/rules';
import { SOCKET_KINDS, type FixedFeature, type Opening, type RoomFile, type Socket } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { Choice } from '../../../ui/components/Choice';
import { Button } from '../../../ui/components/Button';
import { LengthField } from '../../../ui/components/LengthField';
import { itemName, SOCKET_NAMES, itemStrings as t } from './strings';

export type ItemRoom = Pick<RoomFile, 'shape' | 'ceilingMm' | 'type' | 'openings' | 'fixed' | 'sockets'>;
type Item = Opening | FixedFeature | Socket;

interface ItemFieldsProps {
  room: ItemRoom;
  item: ItemRef;
  unitSystem: UnitSystem;
  /** A changed copy of the item, with a short description for undo. */
  onChange: (item: Item, label: string) => void;
}

type Limits = { min: number; max: number };
const SIZE: Limits = { min: 10, max: WALL_LIMITS.maxMm };
const HEIGHT: Limits = { min: 0, max: 20000 };

// The typed measurements of one door, window, fixed feature or socket (OPEN, FIX, SOCK).
// Used by the add-a-room steps and the room screen's details panel alike. Fields follow
// the item, so dragging it in the plan updates the numbers here (ROOM-08.5).
export function ItemFields({ room, item: ref, unitSystem, onChange }: ItemFieldsProps) {
  const item = findItem(room, ref);
  if (!item) return null;
  const name = itemName(room, ref);
  const set = <T extends Item>(patch: Partial<T>) => onChange({ ...item, ...patch } as Item, t.changed(name));
  // ROOM-08.7: picking a wall here does the same as clicking it in the preview.
  const toWall = (wall: number) => onChange(findItem(moveToWall(room, ref, wall), ref) ?? item, t.changed(name));
  const length = (label: string, mm: number, key: string, change: (mm: number) => void, limits = SIZE) => (
    <LengthField key={`${ref.id}-${key}`} label={label} mm={mm} unitSystem={unitSystem} min={limits.min} max={limits.max} onChange={change} />
  );

  if (ref.kind === 'opening') {
    const o = item as Opening;
    const problem = openingProblem(room, o);
    return (
      <div className="item-fields">
        <div className="item-fields__row">
          <WallPick room={room} wall={o.wall} onChange={toWall} />
          {length(t.fromCorner, o.fromCornerMm, 'from', (fromCornerMm) => set<Opening>({ fromCornerMm }), HEIGHT)}
        </div>
        <div className="item-fields__row">
          {length(t.width, o.widthMm, 'width', (widthMm) => set<Opening>({ widthMm }))}
          {length(t.height, o.heightMm, 'height', (heightMm) => set<Opening>({ heightMm }))}
        </div>
        {o.kind === 'window' && length(t.sill, o.sillMm, 'sill', (sillMm) => set<Opening>({ sillMm }), HEIGHT)}
        {o.kind === 'door' && <Choice label={t.doorKind} value={o.glass ? 'glass' : 'solid'} options={[{ value: 'solid', label: t.solidDoor }, { value: 'glass', label: t.glassDoor }]} onChange={(kind) => set<Opening>({ glass: kind === 'glass' })} />}
        {o.kind === 'door' && o.glass && <p className="item-fields__note">{t.glassNote}</p>}
        {o.kind === 'door' && <Choice label={t.hinge} value={o.hinge} options={[{ value: 'left', label: t.hingeLeft }, { value: 'right', label: t.hingeRight }]} onChange={(hinge) => set<Opening>({ hinge })} />}
        {o.kind === 'door' && <Choice label={t.swing} value={o.swing} options={[{ value: 'in', label: t.swingIn }, { value: 'out', label: t.swingOut }]} onChange={(swing) => set<Opening>({ swing })} />}
        {problem && <p className="field__problem" role="alert">{problem}</p>}
      </div>
    );
  }

  if (ref.kind === 'fixed') {
    const f = item as FixedFeature;
    const fullHeight = f.kind === 'column' || f.kind === 'chimney';
    const [, top] = fixedHeights(f, room.ceilingMm);
    // FIX-01.4: a column typed into a wall stops against it, as when it's dragged.
    const change = (patch: Partial<FixedFeature>) => {
      const next = { ...f, ...patch };
      const at = f.kind === 'column' ? fixedCentre(room.shape, next) : null;
      onChange(at ? placeColumn(room.shape, next, at) : next, t.changed(name));
    };
    const middle = f.kind === 'beam' ? centreBeam(room.shape, f) : f;
    const centred = Math.abs(middle.fromCornerMm - f.fromCornerMm) < 1 && Math.abs(middle.outMm - f.outMm) < 1;
    return (
      <div className="item-fields">
        {f.kind === 'other' && <FeatureName value={f.name} onChange={(text) => set<FixedFeature>({ name: text })} />}
        <div className="item-fields__row">
          <WallPick room={room} wall={f.wall} label={f.kind === 'beam' ? t.beamWall : t.wall} onChange={toWall} />
          {length(t.fromCorner, f.fromCornerMm, 'from', (fromCornerMm) => change({ fromCornerMm }), HEIGHT)}
        </div>
        <div className="item-fields__row">
          {length(f.kind === 'beam' ? t.beamLength : t.width, f.widthMm, 'width', (widthMm) => change({ widthMm }))}
          {length(f.kind === 'beam' ? t.width : f.kind === 'column' ? t.columnDepth : t.depth, f.depthMm, 'depth', (depthMm) => change({ depthMm }))}
        </div>
        {f.kind === 'column' && length(t.outFromWall, f.outMm, 'out', (outMm) => change({ outMm }), HEIGHT)}
        {fullHeight && <p className="item-fields__note">{t.floorToCeiling}</p>}
        {f.kind === 'beam' && (
          <div className="item-fields__row">
            {length(t.outFromWall, f.outMm, 'out', (outMm) => change({ outMm }), HEIGHT)}
            {length(t.beamDepth, f.heightMm, 'height', (heightMm) => set<FixedFeature>({ heightMm }))}
          </div>
        )}
        {f.kind === 'beam' && (centred
          ? <p className="item-fields__note">{t.centred}</p>
          : <div><Button onClick={() => onChange(middle, t.changed(name))}>{t.centreIt}</Button></div>)}
        {!fullHeight && f.kind !== 'beam' && (
          <div className="item-fields__row">
            {length(t.height, f.heightMm, 'height', (heightMm) => set<FixedFeature>({ heightMm }))}
            {length(t.fromFloor, f.fromFloorMm, 'floor', (fromFloorMm) => set<FixedFeature>({ fromFloorMm }), HEIGHT)}
          </div>
        )}
        {!fullHeight && top > room.ceilingMm + 0.5 && <p className="field__problem" role="alert">{t.aboveCeiling}</p>}
      </div>
    );
  }

  const s = item as Socket;
  const ws = walls(room.shape);
  const place = s.place;
  return (
    <div className="item-fields">
      <div className="item-fields__row">
        <SelectField label={t.socketKind} value={s.kind} options={SOCKET_KINDS.map((k) => ({ value: k, label: SOCKET_NAMES[k] }))} onChange={(kind) => set<Socket>({ kind: kind as Socket['kind'] })} />
        <SelectField label={t.count} value={String(s.count)} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={(n) => set<Socket>({ count: Number(n) })} />
      </div>
      <Choice label={t.where} value={place.on} options={[{ value: 'wall', label: t.onWall }, { value: 'ceiling', label: t.onCeiling }]}
        onChange={(on) => set<Socket>({ place: on === 'wall'
          ? { on: 'wall', wall: ws.length - 1, fromCornerMm: 400, fromFloorMm: s.kind === 'switch' ? 1200 : 300 }
          : { on: 'ceiling', alongMm: Math.round(ws[0]!.lengthMm / 20) * 10, outMm: 1000 } })} />
      {place.on === 'wall' ? (
        <>
          <div className="item-fields__row">
            <WallPick room={room} wall={place.wall} onChange={toWall} />
            {length(t.fromCorner, place.fromCornerMm, 'from', (fromCornerMm) => set<Socket>({ place: { ...place, fromCornerMm } }), HEIGHT)}
          </div>
          {length(t.fromFloor, place.fromFloorMm, 'floor', (fromFloorMm) => set<Socket>({ place: { ...place, fromFloorMm } }), HEIGHT)}
        </>
      ) : (
        <div className="item-fields__row">
          {length(t.alongA, place.alongMm, 'along', (alongMm) => set<Socket>({ place: { ...place, alongMm } }), HEIGHT)}
          {length(t.outFromA, place.outMm, 'out', (outMm) => set<Socket>({ place: { ...place, outMm } }), HEIGHT)}
        </div>
      )}
    </div>
  );
}

function WallPick({ room, wall, label = t.wall, onChange }: { room: ItemRoom; wall: number; label?: string; onChange: (wall: number) => void }) {
  const options = walls(room.shape).map((w) => ({ value: String(w.index), label: t.wallOption(wallLetter(w.index)) }));
  return <SelectField label={label} value={String(wall)} options={options} onChange={(v) => onChange(Number(v))} />;
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="field__input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** The user's own name for "Something else". Saved when you leave the box, so undo takes the whole word. */
function FeatureName({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { if (text !== value) onChange(text); };
  return (
    <div className="field">
      <label htmlFor={id}>{t.featureName}</label>
      <span className="field__hint">{t.featureNameHint}</span>
      <input id={id} className="field__input" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />
    </div>
  );
}
