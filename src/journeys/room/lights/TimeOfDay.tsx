import { FIRST_HOUR, LAST_HOUR, timeName, TIMES } from '../../../core/room/light';
import { lightStrings as t } from './strings';
import './lights.css';

// LIGHT-02.1: the Time of day box in the 3D view's bottom left corner. A way of looking at the
// room, not a change to it: not saved, not an undo step.
export function TimeOfDay({ hour, onChange }: { hour: number; onChange: (hour: number) => void }) {
  const now = timeName(hour);
  return (
    <div className="time-of-day" role="group" aria-label={t.timeOfDay} data-testid="time-of-day">
      <label htmlFor="time-of-day">{t.timeOfDay}: <b data-testid="time-name">{t.times[now]}</b></label>
      <input id="time-of-day" type="range" min={FIRST_HOUR} max={LAST_HOUR} step={0.25} value={hour} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="time-of-day__chips">
        {TIMES.map((x) => (
          <button key={x.name} type="button" className="time-of-day__chip" aria-pressed={hour === x.hour} onClick={() => onChange(x.hour)}>{t.times[x.name]}</button>
        ))}
      </div>
    </div>
  );
}
