import type { Pixels } from '../../../core/photo/blend';
import { checkPhoto, type PhotoMark } from '../../../core/photo/check';
import { clearPhoto, intoFullSize } from '../../../core/photo/clear';
import { frameMask, type Frame } from '../../../core/photo/frame';
import { layOver, lineUp, SURE_ENOUGH, type LineUp } from '../../../core/photo/lineUp';
import type { RoomForPhotos } from '../../../core/photo/spots';
import { paintMask } from '../../../core/photo/strokes';
import type { Stroke } from '../../../core/room/schema';

// PHOTO-03: emptying a photo takes a few seconds, so it happens here, in the background.

export type EmptyAsk =
  /** `small` is the photo at up to CLEAR_LONGEST, which is what the clearing is worked out on. */
  | { do: 'clear'; photo: Pixels; small: Pixels; strokes: readonly Stroke[]; room: RoomForPhotos; marks: readonly PhotoMark[]; lens: number | undefined; frame: Frame | null }
  /** `by` is known when the copy was lined up before. */
  | { do: 'copy'; photo: Pixels; copy: Pixels; by: LineUp | null };
export type EmptyAnswer = { data: Uint8ClampedArray; by: LineUp | null } | { data: null };

const scope = self as unknown as { onmessage: ((e: MessageEvent<EmptyAsk>) => void) | null; postMessage: (m: EmptyAnswer, transfer?: Transferable[]) => void };

scope.onmessage = ({ data: m }) => {
  let data: Uint8ClampedArray | null = null, by: LineUp | null = null;
  if (m.do === 'clear') {
    const { w, h } = m.small, camera = checkPhoto(m.room, m.marks, { width: w, height: h }, m.lens)?.camera;
    if (camera) data = intoFullSize(m.photo, { w, h, ...clearPhoto(m.small, paintMask(m.strokes, w, h), m.room, camera, frameMask(m.frame, w, h)) });
  } else {
    by = m.by;
    if (!by) { const found = lineUp(m.photo, m.copy); if (found.sure >= SURE_ENOUGH) by = found.by; }
    if (by) data = layOver(m.photo, m.copy, by);
  }
  if (data) scope.postMessage({ data, by }, [data.buffer]);
  else scope.postMessage({ data: null });
};
