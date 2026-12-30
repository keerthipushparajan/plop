// PHOTO-01: what a phone writes into its photos about the lens it used. Only that one number is
// read (never the place or date), and only to give the camera search a good start.

/** The lens as a 35 mm equivalent, from a JPEG's own notes (EXIF), or null when it doesn't say. */
export function lensOf(jpeg: Uint8Array): number | null {
  const d = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
  try {
    if (d.getUint16(0) !== 0xffd8) return null;
    for (let at = 2; at + 4 < d.byteLength;) {
      const mark = d.getUint16(at), size = d.getUint16(at + 2);
      if (mark < 0xff00 || mark === 0xffda) return null;
      if (mark === 0xffe1 && d.getUint32(at + 4) === 0x45786966) return fromTiff(d, at + 10);
      at += 2 + size;
    }
  } catch { /* cut short or damaged: treat it as not saying */ }
  return null;
}

function fromTiff(d: DataView, base: number): number | null {
  const small = d.getUint16(base) === 0x4949;
  const find = (dir: number, tag: number): number | null => {
    const n = d.getUint16(base + dir, small);
    for (let i = 0; i < n; i++) if (d.getUint16(base + dir + 2 + i * 12, small) === tag) return base + dir + 2 + i * 12 + 8;
    return null;
  };
  const link = find(d.getUint32(base + 4, small), 0x8769);
  const value = link === null ? null : find(d.getUint32(link, small), 0xa405);
  const mm = value === null ? 0 : d.getUint16(value, small);
  return mm >= 8 && mm <= 400 ? mm : null;
}
