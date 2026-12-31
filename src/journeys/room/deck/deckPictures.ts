import { viewOf, type PhotoCamera } from '../../../core/photo/match';
import { FINENESS, pictureSize, type RevealView } from '../../../core/reveal/view';
import type { PhotoMatch, RoomDesign } from '../../../core/room/schema';
import { makePhotoPicture } from '../../../view3d/reveal/makePhotoPicture';
import { makePicture } from '../../../view3d/reveal/makePicture';
import type { OtherDesign, RevealSource } from '../../../view3d/reveal/revealFrom';
import { testSize } from '../reveal/useReveal';
import { trimmed, type Emptied } from '../beforeAfter/useEmptied';
import { photoPixels, type LoadedPhoto } from '../beforeAfter/usePhotos';
import { token } from './deckPlan';

// DECK-01.5 / 01.6: one picture of the room at one step, always from the same spot.

export type DeckSpot =
  | { kind: 'photo'; photo: LoadedPhoto; camera: PhotoCamera; match: PhotoMatch; emptied: Emptied | null }
  | { kind: 'realistic'; view: RevealView; pane: { width: number; height: number } }
  | { kind: 'cartoon'; view: RevealView; pane: { width: number; height: number } };
export interface DeckPicture { bytes: Uint8Array<ArrayBuffer>; url: string; width: number; height: number }
export interface Doing { cancel: () => void }

/** Big enough to fill a slide on any screen, without making the file heavy. */
const LONGEST = 1800, CARTOON = 1600, SKETCH = 480, QUALITY = 0.9;
/** A slide's pictures are a little smaller than a reveal, because there are many of them. */
const FINE = { draft: { longest: 800, samples: 16 }, good: { longest: 1000, samples: 26 }, best: { longest: 1280, samples: 40 } } satisfies Record<keyof typeof FINENESS, unknown>;

export const spotShape = (s: DeckSpot) => (s.kind === 'photo' ? (s.emptied ? { width: s.emptied.trim.w, height: s.emptied.trim.h } : s.photo) : s.pane);
const isBare = (d: RoomDesign) => !d.products.length && !Object.keys(d.curtains).length && !Object.keys(d.paint.walls).length && !d.paint.floor && !d.paint.ceiling
  && !Object.keys(d.finishes.walls).length && !d.finishes.floor && !d.finishes.ceiling && !d.finishes.areas.length;

async function jpegOf(canvas: HTMLCanvasElement, longest = LONGEST): Promise<DeckPicture> {
  const k = Math.min(1, longest / Math.max(canvas.width, canvas.height)), out = document.createElement('canvas');
  out.width = Math.round(canvas.width * k); out.height = Math.round(canvas.height * k);
  const g = out.getContext('2d')!;
  // The 3D view is see-through around the room, and a photo file has no see-through: it would turn black.
  g.fillStyle = token('--canvas');
  g.fillRect(0, 0, out.width, out.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob>((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/jpeg', QUALITY));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), url: URL.createObjectURL(blob), width: out.width, height: out.height };
}
const onCanvas = (picture: ImageData) => {
  const c = document.createElement('canvas');
  c.width = picture.width; c.height = picture.height;
  c.getContext('2d')!.putImageData(picture, 0, 0);
  return c;
};

/** The small cartoon that stands in on the steps screen until the real picture is made. */
export async function sketchOf(source: RevealSource, spot: DeckSpot, hour: number, other: OtherDesign): Promise<DeckPicture> {
  const [view, shape] = spot.kind === 'photo' ? [viewOf(spot.camera, spot.photo), spot.photo] : [spot.view, spot.pane];
  return jpegOf(await source.cartoon(view, hour, pictureSize(shape, SKETCH), other));
}

interface Ask {
  source: RevealSource;
  spot: DeckSpot;
  hour: number;
  design: RoomDesign;
  other: OtherDesign;
  quality: keyof typeof FINENESS;
  /** The light of the bare room, shared by pictures with the same walls. */
  bare: Map<string, Float32Array>;
  onProgress: (share: number) => void;
  /** Told of what is running, so it can be stopped. */
  onJob: (job: Doing) => void;
}

/** Null when it was stopped. */
export async function makeDeckPicture({ source, spot, hour, design, other, quality, bare, onProgress, onJob }: Ask): Promise<DeckPicture | null> {
  if (spot.kind === 'cartoon') return jpegOf(await source.cartoon(spot.view, hour, pictureSize(spot.pane, testSize()?.longest ?? CARTOON), other));
  const fine = testSize() ?? FINE[quality];
  if (spot.kind === 'realistic') {
    const size = pictureSize(spot.pane, fine.longest), { scene, mood } = await source.scene(spot.view, hour, size, other);
    const job = makePicture(scene, { ...size, samples: fine.samples, mood, onProgress });
    onJob(job);
    const picture = await job.done;
    return picture && jpegOf(onCanvas(picture));
  }
  const { photo, camera, match, emptied } = spot, { canvas, ...pixels } = await photoPixels(photo);
  if (emptied) pixels.data = emptied.data;
  let picture: ImageData | null = new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.w, pixels.h);
  // Nothing new yet: the emptied photo just as it is.
  if (!isBare(design)) {
    const size = pictureSize(photo, fine.longest), scenes = await source.photo(viewOf(camera, photo), hour, size, other);
    const key = JSON.stringify([size, camera, hour, design.paint, design.finishes, design.curtains]);
    const job = makePhotoPicture(scenes, pixels, match.frame, { ...size, samples: fine.samples, onProgress, bare: { kept: bare, key } });
    onJob(job);
    picture = await job.done;
  }
  if (!picture) return null;
  canvas.getContext('2d')!.putImageData(picture, 0, 0);
  return jpegOf(emptied ? trimmed(canvas, emptied.trim) : canvas);
}
