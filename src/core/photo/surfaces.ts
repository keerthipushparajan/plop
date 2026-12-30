import type { Point } from '../room/geometry';

/** Is a place inside this outline? */
export function inShape(shape: readonly Point[], [x, y]: Point): boolean {
  let within = false;
  shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length]!; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) within = !within; });
  return within;
}
