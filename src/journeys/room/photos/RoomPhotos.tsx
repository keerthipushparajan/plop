import { useEffect, useState } from 'react';
import type { PickedPhoto } from '../../../core/bridge';
import { Button } from '../../../ui/components/Button';
import { Icon } from '../../../ui/components/Icon';
import { beforeAfterStrings } from '../beforeAfter/strings';
import { PhotoDrop, PhotoThumbs, PhotoTips } from './PhotoDrop';
import { photoStrings as t } from './strings';

interface RoomPhotosProps {
  project: string;
  roomFolder: string;
  photos: { file: string }[];
  onAdd: (added: { file: string }[], label: string) => void;
  onRemove: (file: string, label: string) => void;
  /** REND-03: the before and after of these photos. */
  onBeforeAfter: () => void;
}

// The room's photos on the room screen (ROOM-06.1): a strip of previews, and more can be added.
export function RoomPhotos({ project, roomFolder, photos, onAdd, onRemove, onBeforeAfter }: RoomPhotosProps) {
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  const files = photos.map((p) => p.file);
  const key = files.join('\n');
  useEffect(() => {
    let alive = true;
    const missing = key.split('\n').filter((f) => f && !(f in thumbs));
    if (missing.length) void window.plop.rooms.photoThumbs(project, roomFolder, missing).then((more) => { if (alive) setThumbs((cur) => ({ ...cur, ...more })); });
    return () => { alive = false; };
    // thumbs is only read to skip work already done
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, roomFolder, key]);

  const add = async (picked: PickedPhoto[]) => {
    if (!picked.length) return;
    const added = await window.plop.rooms.importPhotos(project, roomFolder, picked.map((p) => p.path));
    if (added.length) onAdd(added, t.added(added.length));
  };
  return (
    <>
      <h2>{t.title}</h2>
      {files.length === 0 && <p className="room-screen__note">{t.none}</p>}
      {files.length > 0 && <div className="room-photos__before-after"><Button variant="main" icon={<Icon name="compare" />} onClick={onBeforeAfter}>{beforeAfterStrings.open}</Button><p className="room-screen__note">{beforeAfterStrings.openNote}</p></div>}
      <PhotoThumbs photos={files.map((f) => ({ key: f, src: thumbs[f] ?? null, name: f.slice(f.indexOf('/') + 1) }))} onRemove={(f) => onRemove(f, t.removed)} />
      {files.length > 0 && <p className="room-screen__note">{t.removeNote}</p>}
      <PhotoDrop onPicked={(p) => void add(p)} />
      <PhotoTips />
    </>
  );
}
