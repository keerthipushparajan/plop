import { useState } from 'react';
import type { ProjectSummary } from '../../core/project';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS } from '../../core/room/rules';
import { ROOM_TYPES, type RoomShape, type RoomSummary, type RoomType } from '../../core/room/schema';
import { PlanView } from '../../plan2d/PlanView';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { LengthField } from '../../ui/components/LengthField';
import { addRoomStrings as t, ROOM_TYPE_HINTS, ROOM_TYPE_NAMES } from './strings';
import './add-room.css';

interface AddRoomWizardProps {
  project: ProjectSummary;
  suggestedName: string;
  onCancel: () => void;
  onCreated: (room: RoomSummary) => void;
}

const SHAPES = ['rectangle', 'l-shape', 'walls', 'drawn'] as const;

// J3 Add a room (ROOM-00). Step by step with a live plan beside it. In this build only the
// first two steps exist and only rectangles can be made (ROOM-01); the other steps and
// shapes arrive in the next builds. Back and Next never lose what was typed (ROOM-00.2),
// because every answer lives here until the room is made.
export function AddRoomWizard({ project, suggestedName, onCancel, onCreated }: AddRoomWizardProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(suggestedName);
  const [type, setType] = useState<RoomType>('living');
  const [lengthMm, setLength] = useState(4200);
  const [widthMm, setWidth] = useState(3600);
  const [ceilingMm, setCeiling] = useState(2400);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shape: RoomShape = { kind: 'rectangle', lengthMm, widthMm };
  const named = name.trim() !== '';
  const hint = ROOM_TYPE_HINTS[type];

  const create = async () => {
    setBusy(true);
    setFailed(false);
    try {
      onCreated(await window.plop.rooms.create(project.folder, { name: name.trim(), type, shape, ceilingMm }));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="add-room" data-testid="add-room">
      <nav className="add-room__rail" aria-label={t.title}>
        <h1>{t.title}</h1>
        <ol>
          {t.steps.map((label, i) => (
            <li key={label}>
              <button type="button" aria-current={i === step ? 'step' : undefined} className={i < step ? 'is-done' : ''} disabled={i > 0 && !named} onClick={() => setStep(i)}>
                <span className="add-room__num">{i < step ? '✓' : i + 1}</span>{label}
              </button>
            </li>
          ))}
        </ol>
        <p className="add-room__later">{t.laterSteps}</p>
        <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
      </nav>

      <form className="add-room__form" onSubmit={(e) => { e.preventDefault(); if (step === 0 && named) setStep(1); else if (step === 1) void create(); }}>
        {step === 0 ? (
          <>
            <h2>{t.nameTitle}</h2>
            <div className="field">
              <label htmlFor="room-name">{t.name}</label>
              <input id="room-name" className="field__input" value={name} autoFocus maxLength={120} onChange={(e) => setName(e.target.value)} aria-invalid={!named} />
              {!named && <span className="field__problem" role="alert">{t.nameNeeded}</span>}
            </div>
            <fieldset className="field">
              <legend>{t.type}</legend>
              <div className="add-room__chips">
                {ROOM_TYPES.map((k) => (
                  <button key={k} type="button" className="add-room__chip" aria-pressed={k === type} onClick={() => setType(k)}>{ROOM_TYPE_NAMES[k]}</button>
                ))}
              </div>
            </fieldset>
            {hint && <p className="add-room__hint">{hint}</p>}
          </>
        ) : (
          <>
            <h2>{t.shapeTitle}</h2>
            <p className="add-room__lede">{t.shapeLede}</p>
            <div className="add-room__shapes" role="group" aria-label={t.shapeTitle}>
              {SHAPES.map((k) => (
                <button key={k} type="button" className="add-room__shape" aria-pressed={k === 'rectangle'} disabled={k !== 'rectangle'}>
                  {k === 'rectangle' && <CropMarks />}
                  <strong>{t.shapes[k][0]}</strong>
                  <small>{t.shapes[k][1]}</small>
                </button>
              ))}
            </div>
            <div className="add-room__row">
              <LengthField label={t.length} mm={lengthMm} unitSystem={project.unitSystem} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm} live onChange={setLength} warn={(v) => (unusualWall(v) ? t.unusualWall : null)} />
              <LengthField label={t.width} mm={widthMm} unitSystem={project.unitSystem} min={WALL_LIMITS.minMm} max={WALL_LIMITS.maxMm} live onChange={setWidth} warn={(v) => (unusualWall(v) ? t.unusualWall : null)} />
            </div>
            <LengthField label={t.ceiling} mm={ceilingMm} unitSystem={project.unitSystem} min={CEILING_LIMITS.minMm} max={CEILING_LIMITS.maxMm} live onChange={setCeiling} warn={(v) => (unusualCeiling(v) ? t.unusualCeiling : null)} />
            {failed && <p className="field__problem" role="alert">{t.failed}</p>}
          </>
        )}
        <div className="add-room__foot">
          {step > 0 && <Button onClick={() => setStep(step - 1)}>{t.back}</Button>}
          <span className="add-room__spacer" />
          <Button type="submit" variant="main" big={step === 1} disabled={!named || busy}>{step === 0 ? t.next : t.create}</Button>
        </div>
      </form>

      <section className="add-room__preview" aria-label={t.preview}>
        <span className="label-caps">{t.preview}</span>
        <div className="add-room__plan">
          <PlanView shape={shape} unitSystem={project.unitSystem} lengths="all" label={t.previewLabel(name || t.title)} />
        </div>
      </section>
    </div>
  );
}
