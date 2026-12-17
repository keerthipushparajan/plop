import { COMPASS, compassPoint, wallBearings } from '../../../core/room/light';
import { wallLetter } from '../../../core/room/geometry';
import type { PlacedLight, RoomFile } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { lightStrings as t } from './strings';
import './lights.css';

export interface RoomLight { id: string; name: string; bulb: PlacedLight }

interface LightsPanelProps {
  room: Pick<RoomFile, 'shape' | 'openings' | 'wallAFacesDeg'>;
  lights: RoomLight[];
  windowName: (id: string) => string;
  onSwitch: (id: string, on: boolean) => void;
  onAll: (on: boolean) => void;
  onFacing: (deg: number) => void;
}

// LIGHT-01.2 / LIGHT-02.3: every light in the room with its switch, all on or off, and which
// way the room faces (as in the approved mockup).
export function LightsPanel({ room, lights, windowName, onSwitch, onAll, onFacing }: LightsPanelProps) {
  const bearings = wallBearings(room.shape, room.wallAFacesDeg ?? 0);
  const windows = room.openings.filter((o) => o.kind === 'window' && !o.hidden);
  return (
    <div className="lights-panel" data-testid="lights-panel">
      <h2>{t.title}</h2>
      <p className="room-screen__note">{t.intro}</p>
      {lights.length === 0 && <p className="room-screen__note">{t.none}</p>}
      {lights.length > 0 && (
        <>
          <ul className="lights-panel__list">
            {lights.map((l) => (
              <li key={l.id} className="lights-panel__light">
                <span><b>{l.name}</b> · {t.facts(l.bulb.lumens, l.bulb.kelvin)}</span>
                <button type="button" role="switch" aria-checked={l.bulb.on} aria-label={l.name} className="switch__track" onClick={() => onSwitch(l.id, !l.bulb.on)}>
                  <span className="switch__thumb" /><span className="switch__text">{l.bulb.on ? 'On' : 'Off'}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="lights-panel__all">
            <Button onClick={() => onAll(true)}>{t.allOn}</Button>
            <Button onClick={() => onAll(false)}>{t.allOff}</Button>
          </div>
        </>
      )}
      <fieldset className="field">
        <legend>{t.facing}</legend>
        <div className="add-room__chips" role="group" aria-label={t.facing}>
          {COMPASS.map((c, i) => (
            <button key={c} type="button" className="add-room__chip" aria-pressed={room.wallAFacesDeg === i * 45} aria-label={t.facingLabel(t.compass[c])} onClick={() => onFacing(i * 45)}>{c}</button>
          ))}
        </div>
      </fieldset>
      <p className="room-screen__note" data-testid="facing-note">
        {t.facingNote} {room.wallAFacesDeg === null && t.notSet}
        {windows.map((o) => ` ${t.windowFaces(windowName(o.id), wallLetter(o.wall), t.compass[compassPoint(bearings[o.wall] ?? 0)])}`)}
      </p>
    </div>
  );
}
