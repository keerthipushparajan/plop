import { useEffect, useState } from 'react';
import { areaMm2, walls, wallLetter } from '../../core/room/geometry';
import type { RoomFile, RoomSummary, Socket } from '../../core/room/schema';
import type { UnitSystem } from '../../core/settings';
import { formatLength } from '../../core/units';
import { Button } from '../../ui/components/Button';
import { Dialog } from '../../ui/components/Dialog';
import { itemName } from '../room/items/strings';
import { compassPoint } from '../../core/room/light';
import { directionStrings } from '../room/direction/strings';
import { lightStrings } from '../room/lights/strings';
import { addRoomStrings, ROOM_TYPE_NAMES } from '../room/strings';
import { projectStrings as t } from './strings';
import './room-dialogs.css';

/** PROJ-06.5: a new name for the room; its folder follows. */
export function RoomNameDialog({ name, onCancel, onSubmit }: { name: string; onCancel: () => void; onSubmit: (name: string) => void }) {
  const [typed, setTyped] = useState(name);
  return (
    <Dialog title={t.roomRenameTitle} onClose={onCancel}>
      <form style={{ display: 'contents' }} onSubmit={(e) => { e.preventDefault(); onSubmit(typed.trim() || name); }}>
        <div className="dialog__field">
          <label htmlFor="room-new-name">{t.roomNameLabel}</label>
          <input id="room-new-name" type="text" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} onFocus={(e) => e.target.select()} />
        </div>
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
          <Button type="submit" variant="main">{t.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** PROJ-06.7: always asks first, and only ever moves to the Recycle Bin. */
export function RoomBinDialog({ name, onCancel, onConfirm }: { name: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Dialog title={t.roomBinTitle(name)} onClose={onCancel}>
      <p>{t.roomBinBody}</p>
      <div className="dialog__actions">
        <Button variant="quiet" data-autofocus onClick={onCancel}>{t.keep}</Button>
        <Button variant="main" onClick={onConfirm}>{t.roomBin}</Button>
      </div>
    </Dialog>
  );
}

interface DetailsProps {
  project: string;
  room: RoomSummary;
  unitSystem: UnitSystem;
  onClose: () => void;
  onEdit: () => void;
}

/** PROJ-06.8: the room's specification, read only, with a way into the room to change it. */
export function RoomDetailsDialog({ project, room, unitSystem, onClose, onEdit }: DetailsProps) {
  const [file, setFile] = useState<RoomFile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    window.plop.rooms.load(project, room.folder).then((f) => { if (alive) setFile(f); }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [project, room.folder]);

  return (
    <Dialog title={room.name} onClose={onClose}>
      {failed && <p>{t.failed}</p>}
      {!failed && !file && <p>{t.spec.loading}</p>}
      {file && <RoomSpec room={file} unitSystem={unitSystem} />}
      <div className="dialog__actions">
        <Button variant="quiet" onClick={onClose}>{t.close}</Button>
        <Button variant="main" onClick={onEdit}>{t.editRoom}</Button>
      </div>
    </Dialog>
  );
}

function RoomSpec({ room, unitSystem }: { room: RoomFile; unitSystem: UnitSystem }) {
  const f = (mm: number) => formatLength(mm, unitSystem);
  const ws = walls(room.shape);
  const where = (s: Socket) => (s.place.on === 'ceiling' ? t.spec.ceilingPlace : `${t.spec.onWall(wallLetter(s.place.wall))}${t.spec.atHeight(f(s.place.fromFloorMm))}`);
  const rows: [string, React.ReactNode][] = [
    [t.spec.type, ROOM_TYPE_NAMES[room.type]],
    [t.spec.shape, addRoomStrings.shapes[room.shape.kind][0]],
    [t.spec.walls, <ul key="w">{ws.map((w) => <li key={w.index}>{wallLetter(w.index)}: {f(w.lengthMm)}</li>)}</ul>],
    [t.spec.faces, room.wallAFacesDeg === null ? t.spec.facesNotSet : directionStrings.one(wallLetter(0), lightStrings.compass[compassPoint(room.wallAFacesDeg)])],
    [t.spec.ceiling, f(room.ceilingMm)],
    [t.spec.area, t.area((areaMm2(room.shape) / 1e6).toFixed(1))],
    [t.spec.perimeter, f(ws.reduce((sum, w) => sum + w.lengthMm, 0))],
    [t.spec.openings, list(room.openings.map((o) => `${itemName(room, { kind: 'opening', id: o.id })}: ${t.spec.onWall(wallLetter(o.wall))}, ${t.spec.size(f(o.widthMm), f(o.heightMm))}${o.kind === 'window' ? t.spec.sill(f(o.sillMm)) : o.kind === 'door' && o.glass ? t.spec.glass : ''}`))],
    [t.spec.fixed, list(room.fixed.map((x) => `${itemName(room, { kind: 'fixed', id: x.id })}: ${t.spec.onWall(wallLetter(x.wall))}${x.outMm > 0 ? t.spec.out(f(x.outMm)) : ''}, ${t.spec.fixedSize(f(x.widthMm), f(x.depthMm), f(x.heightMm))}`))],
    [t.spec.sockets, list(room.sockets.map((s) => `${itemName(room, { kind: 'socket', id: s.id })}: ${where(s)}`))],
    [t.spec.photos, t.spec.photoCount(room.photos.length)],
    [t.spec.made, new Date(room.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }).toLowerCase()],
  ];
  return (
    <dl className="room-spec" data-testid="room-spec">
      {rows.map(([label, value]) => (
        <div key={label} className="room-spec__row">
          <dt className="label-caps">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function list(lines: string[]): React.ReactNode {
  if (lines.length === 0) return t.spec.none;
  return <ul>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>;
}
