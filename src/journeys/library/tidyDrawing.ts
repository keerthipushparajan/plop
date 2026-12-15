import type { PhotoPieces } from '../../view3d/photoPieces';

// PROD-02.9 / 02.10: drawing Tidy the cut-out's photo (kept bright, left out faded with stripes)
// and the cut-out on a checkered background. Colours come from the design tokens (CLAUDE.md 8.1).

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** The longest side the photo is drawn at; the canvas is then scaled to fit by CSS. */
const PHOTO_MAX = 1024;
const STRIPE_GAP = 8;
const CHECKER = 14;
/** The cut-out card leaves this share of room around the kept parts. */
const CUT_ROOM = 0.08;
const CUT_WIDTH = 520;

/** A canvas the size of the tidy grid, opaque wherever a pixel's piece has `keep` equal to `value`. */
function maskCanvas(base: PhotoPieces, keep: Uint8Array, value: 0 | 1): HTMLCanvasElement {
  const { w, h, pieces } = base;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const d = g.createImageData(w, h);
  for (let p = 0; p < w * h; p++) if (keep[pieces.label[p]!] === value) d.data[p * 4 + 3] = 255;
  g.putImageData(d, 0, 0);
  return c;
}

let stripeTile: HTMLCanvasElement | null = null;
function stripes(): HTMLCanvasElement {
  if (stripeTile) return stripeTile;
  const c = document.createElement('canvas');
  c.width = c.height = STRIPE_GAP;
  const g = c.getContext('2d')!;
  g.strokeStyle = token('--cutout-stripe');
  g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, STRIPE_GAP); g.lineTo(STRIPE_GAP, 0); g.stroke();
  return (stripeTile = c);
}

/** The photo with left-out parts faded and striped, the piece under the pointer outlined, and a box being drawn. */
export function drawTidyPhoto(canvas: HTMLCanvasElement, base: PhotoPieces, keep: Uint8Array, hover: number, big: boolean, box: readonly number[] | null): void {
  const s = Math.min(1, PHOTO_MAX / Math.max(base.img.naturalWidth, base.img.naturalHeight));
  const W = Math.round(base.img.naturalWidth * s), H = Math.round(base.img.naturalHeight * s);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  g.drawImage(base.img, 0, 0, W, H);
  const over = document.createElement('canvas');
  over.width = W; over.height = H;
  const og = over.getContext('2d')!;
  og.drawImage(maskCanvas(base, keep, 0), 0, 0, W, H);
  og.globalCompositeOperation = 'source-in';
  og.fillStyle = token('--cutout-faded');
  og.fillRect(0, 0, W, H);
  og.globalCompositeOperation = 'source-atop';
  og.fillStyle = og.createPattern(stripes(), 'repeat')!;
  og.fillRect(0, 0, W, H);
  g.drawImage(over, 0, 0);
  if (hover >= 0) {
    const { w, h, pieces } = base, sx = W / w, sy = H / h;
    const inPiece = (p: number) => (big ? pieces.group[pieces.label[p]!] === hover : pieces.label[p] === hover);
    g.fillStyle = token('--cobalt');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!inPiece(p)) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !inPiece(p - 1) || !inPiece(p + 1) || !inPiece(p - w) || !inPiece(p + w)) g.fillRect(x * sx - 1.5, y * sy - 1.5, sx + 3, sy + 3);
    }
  }
  if (box) {
    g.strokeStyle = token('--cobalt');
    g.lineWidth = 3;
    g.setLineDash([10, 6]);
    g.strokeRect(box[0]! * W, box[1]! * H, (box[2]! - box[0]!) * W, (box[3]! - box[1]!) * H);
    g.setLineDash([]);
  }
}

/** PROD-02.10: the kept parts on a checkered background, cropped so the product fills the card. */
export function drawCutout(canvas: HTMLCanvasElement, base: PhotoPieces, keep: Uint8Array): void {
  const { w, h, pieces } = base;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let p = 0; p < w * h; p++) if (keep[pieces.label[p]!]) { const x = p % w, y = (p - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  const room = Math.round(Math.max(x1 - x0, y1 - y0) * CUT_ROOM);
  x0 = Math.max(0, x0 - room); y0 = Math.max(0, y0 - room); x1 = Math.min(w - 1, x1 + room); y1 = Math.min(h - 1, y1 + room);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const W = CUT_WIDTH, H = Math.min(Math.round(W * 1.25), Math.round((W * ch) / cw)), s = Math.min(W / cw, H / ch);
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  const light = token('--paper'), dark = token('--cutout-checker');
  for (let y = 0; y < H; y += CHECKER) for (let x = 0; x < W; x += CHECKER) { g.fillStyle = ((x + y) / CHECKER) % 2 ? light : dark; g.fillRect(x, y, CHECKER, CHECKER); }
  const product = document.createElement('canvas');
  product.width = W; product.height = H;
  const pg = product.getContext('2d')!;
  const k = base.img.naturalWidth / w, dw = cw * s, dh = ch * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
  pg.drawImage(base.img, x0 * k, y0 * k, cw * k, ch * k, ox, oy, dw, dh);
  pg.globalCompositeOperation = 'destination-in';
  pg.drawImage(maskCanvas(base, keep, 1), x0, y0, cw, ch, ox, oy, dw, dh);
  g.drawImage(product, 0, 0);
}
