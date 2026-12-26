import { useCallback, useState, type DragEvent } from 'react';
import type { PickedPhoto } from '../../../core/bridge';
import { Button } from '../../../ui/components/Button';
import { TakePicture } from './TakePicture';
import { photoStrings as t } from './strings';
import './photos.css';

interface PhotoDropProps {
  onPicked: (photos: PickedPhoto[]) => void;
}

// ROOM-06.1: choose photos from the computer, or drop them here. ROOM-06.3: or take one now.
export function PhotoDrop({ onPicked }: PhotoDropProps) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const closeCamera = useCallback(() => setCamera(false), []);
  const take = async (get: () => Promise<PickedPhoto[]>) => {
    setBusy(true);
    try { onPicked(await get()); } finally { setBusy(false); }
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files];
    if (files.length) void take(() => window.plop.photos.fromDrop(files));
  };
  return (
    <div className={`photo-drop${over ? ' is-over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} data-testid="photo-drop">
      <button type="button" className="photo-drop__button" disabled={busy} onClick={() => void take(() => window.plop.photos.pick())}>
        <b>{t.add}</b>
        <span>{t.addHint}</span>
      </button>
      <div className="photo-drop__camera">
        <Button onClick={() => setCamera(true)}>{t.takePicture}</Button>
      </div>
      {camera && <TakePicture onTaken={onPicked} onClose={closeCamera} />}
    </div>
  );
}

interface Thumb { key: string; src: string | null; name: string }

export function PhotoThumbs({ photos, onRemove }: { photos: Thumb[]; onRemove?: (key: string) => void }) {
  if (!photos.length) return null;
  return (
    <ul className="photo-thumbs" aria-label={t.listLabel}>
      {photos.map((p, i) => (
        <li key={p.key} className="photo-thumbs__item" data-testid="photo-thumb">
          {p.src ? <img src={p.src} alt={t.alt(i + 1)} /> : <span className="photo-thumbs__none">{p.name}</span>}
          {onRemove && (
            <button type="button" aria-label={t.remove(i + 1)} onClick={() => onRemove(p.key)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PhotoTips() {
  return (
    <div className="photo-tips">
      <b>{t.tipsTitle}</b>
      <ul>{t.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
    </div>
  );
}
