import type { Stroke } from '../room/schema';

// PHOTO-03.2: what was painted over a photo, as a mask. Strokes are kept as shares of the photo,
// so they fit any size of it, and a later one paints or rubs out over the earlier ones.

export function paintMask(strokes: readonly Stroke[], w: number, h: number): Uint8Array {
  const mask = new Uint8Array(w * h);
  for (const { rub, size, points } of strokes) {
    const r = Math.max(0.5, (size * w) / 2), to = rub ? 0 : 1;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)]!, ax = a[0] * w, ay = a[1] * h, bx = p[0] * w, by = p[1] * h, dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= Math.min(h - 1, Math.max(ay, by) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(w - 1, Math.max(ax, bx) + r); x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, t = long ? Math.min(1, Math.max(0, (px * dx + py * dy) / long)) : 0;
        if ((px - dx * t) ** 2 + (py - dy * t) ** 2 <= r * r) mask[y * w + x] = to;
      }
    });
  }
  return mask;
}
