import { useEffect, useRef, useState } from 'react';

// The room's own photos at full size, the right way up, as the phone meant them.

export interface LoadedPhoto { url: string; blob: Blob; width: number; height: number; /** Its lens against its long side, when the photo says. */ lens: number | undefined }

export function usePhotos(project: string, roomFolder: string, files: readonly string[], on: boolean): Record<string, LoadedPhoto | null> {
  const [photos, setPhotos] = useState<Record<string, LoadedPhoto | null>>({});
  const all = useRef(photos), asked = useRef(new Set<string>());
  all.current = photos;
  const key = files.join('\n');
  useEffect(() => {
    if (!on) return;
    for (const file of key.split('\n')) {
      if (!file || asked.current.has(file)) continue;
      asked.current.add(file);
      void loadPhoto(project, roomFolder, file).then((p) => setPhotos((now) => ({ ...now, [file]: p })));
    }
  }, [project, roomFolder, key, on]);
  useEffect(() => () => Object.values(all.current).forEach((p) => p && URL.revokeObjectURL(p.url)), []);
  return photos;
}

/** One picture from the room's photos/ folder, or null when it can't be read. Whoever asks lets go of its `url`. */
export async function loadPhoto(project: string, roomFolder: string, file: string): Promise<LoadedPhoto | null> {
  try {
    const got = await window.plop.rooms.photo(project, roomFolder, file);
    if (!got) return null;
    const blob = new Blob([got.bytes as Uint8Array<ArrayBuffer>], { type: got.type }), url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    await img.decode();
    return { url, blob, width: img.naturalWidth, height: img.naturalHeight, lens: got.lensMm ? got.lensMm / 36 : undefined };
  } catch { return null; }
}

export const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));

/** The longest a before or after picture gets: sharp on any screen, without taking long to save. */
const LONGEST = 2560;

/** The photo's own dots, for putting the design in, and its size then. */
export async function photoPixels(photo: LoadedPhoto, longest = LONGEST): Promise<{ canvas: HTMLCanvasElement; w: number; h: number; data: Uint8ClampedArray }> {
  const k = Math.min(1, longest / Math.max(photo.width, photo.height)), canvas = document.createElement('canvas');
  canvas.width = Math.round(photo.width * k); canvas.height = Math.round(photo.height * k);
  const g = canvas.getContext('2d')!, img = new Image();
  img.src = photo.url;
  await img.decode();
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, w: canvas.width, h: canvas.height, data: g.getImageData(0, 0, canvas.width, canvas.height).data };
}
