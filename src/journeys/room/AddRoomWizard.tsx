import { useState } from 'react';
import type { PickedPhoto } from '../../core/bridge';
import type { Point } from '../../core/room/geometry';
import { dragItemTo, type ItemRef } from '../../core/room/items';
import type { ProjectSummary } from '../../core/project';
import { CEILING_LIMITS, unusualCeiling, unusualWall, WALL_LIMITS } from '../../core/room/rules';
import { ROOM_TYPES, type FixedFeature, type Opening, type RoomShape, type RoomSummary, type RoomType, type Socket } from '../../core/room/schema';
import { PlanView, type PlanSelection } from '../../plan2d/PlanView';
import { Button } from '../../ui/components/Button';
import { CropMarks } from '../../ui/components/CropMarks';
import { LengthField } from '../../ui/components/LengthField';
import { ItemStep } from './items/ItemStep';
import { itemName } from './items/strings';
import { PhotoDrop, PhotoThumbs, PhotoTips } from './photos/PhotoDrop';
import { photoStrings } from './photos/strings';
import { addRoomStrings as t, ROOM_TYPE_HINTS, ROOM_TYPE_NAMES } from './strings';
import './add-room.css';

interface AddRoomWizardProps {
  project: ProjectSummary;
  suggestedName: string;
  onCancel: () => void;
  onCreated: (room: RoomSummary) => void;
}

const SHAPES = ['rectangle', 'l-shape', 'walls', 'drawn'] as const;

const LAST_STEP = 5;
const ITEM_STEPS = { 2: 'opening', 3: 'fixed', 4: 'socket' } as const;

// J3 Add a room (ROOM-00). Step by step with a live plan beside it. Only rectangles can be
// made in this build (ROOM-01); the other shapes arrive in the next builds. Back and Next
// never lose what was typed (ROOM-00.2), because every answer lives here until the room is
// made. Only the name, shape and size are needed; every later step can be skipped (ROOM-00.1).
export function AddRoomWizard({ project, suggestedName, onCancel, onCreated }: AddRoomWizardProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(suggestedName);
  const [type, setType] = useState<RoomType>('living');
  const [lengthMm, setLength] = useState(4200);
  const [widthMm, setWidth] = useState(3600);
  const [ceilingMm, setCeiling] = useState(2400);
  const [items, setItems] = useState<{ openings: Opening[]; fixed: FixedFeature[]; sockets: Socket[] }>({ openings: [], fixed: [], sockets: [] });
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [selected, setSelected] = useState<ItemRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shape: RoomShape = { kind: 'rectangle', lengthMm, widthMm };
  const room = { shape, ceilingMm, type, ...items };
  const named = name.trim() !== '';
  const hint = ROOM_TYPE_HINTS[type];
  const itemStep = (ITEM_STEPS as Record<number, 'opening' | 'fixed' | 'socket'>)[step];

  // ROOM-08.1: dragging in the preview moves the item and its typed numbers follow.
  const drag = (ref: ItemRef, p: Point) => {
    setItems((cur) => {
      const moved = dragItemTo({ shape, ...cur }, ref, p);
      return { openings: moved.openings, fixed: moved.fixed, sockets: moved.sockets };
    });
  };
  const selectInPlan = (s: PlanSelection) => setSelected(s?.kind === 'item' ? s.ref : null);
  const addPhotos = (picked: PickedPhoto[]) => setPhotos((cur) => [...cur, ...picked.filter((p) => !cur.some((c) => c.path === p.path))]);

  const create = async () => {
    setBusy(true);
    setFailed(false);
    try {
      onCreated(await window.plop.rooms.create(project.folder, { name: name.trim(), type, shape, ceilingMm, ...items, photos: photos.map((p) => p.path) }));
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
        <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
      </nav>

      <form className="add-room__form" onSubmit={(e) => { e.preventDefault(); if (!named) return; if (step < LAST_STEP) setStep(step + 1); else void create(); }}>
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
        ) : step === 1 ? (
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
          </>
        ) : itemStep ? (
          <ItemStep kind={itemStep} room={room} unitSystem={project.unitSystem} selected={selected} onSelect={setSelected}
            onRoomChange={(r) => setItems({ openings: r.openings, fixed: r.fixed, sockets: r.sockets })} />
        ) : (
          <>
            <h2>{photoStrings.title}</h2>
            <p className="add-room__lede">{photoStrings.lede}</p>
            <PhotoDrop onPicked={addPhotos} />
            <PhotoThumbs photos={photos.map((p) => ({ key: p.path, src: p.thumb, name: p.name }))} onRemove={(path) => setPhotos((cur) => cur.filter((p) => p.path !== path))} />
            <PhotoTips />
          </>
        )}
        {failed && <p className="field__problem" role="alert">{t.failed}</p>}
        <div className="add-room__foot">
          {step > 0 && <Button onClick={() => setStep(step - 1)}>{t.back}</Button>}
          <span className="add-room__spacer" />
          {step >= 1 && step < LAST_STEP && <Button variant="quiet" disabled={!named || busy} onClick={() => void create()}>{t.createNow}</Button>}
          <Button type="submit" variant="main" big={step === LAST_STEP} disabled={!named || busy}>{step < LAST_STEP ? t.next : t.create}</Button>
        </div>
      </form>

      <section className="add-room__preview" aria-label={t.preview}>
        <span className="label-caps">{step >= 2 && step <= 4 ? t.previewDrag : t.preview}</span>
        <div className="add-room__plan">
          <PlanView shape={shape} unitSystem={project.unitSystem} lengths="all" label={t.previewLabel(name || t.title)} contents={room}
            selection={selected ? { kind: 'item', ref: selected } : null} onSelect={selectInPlan} itemName={(ref) => itemName(room, ref)} onDragItem={drag} />
        </div>
      </section>
    </div>
  );
}
