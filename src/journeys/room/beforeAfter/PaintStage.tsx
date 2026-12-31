import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Stroke } from '../../../core/room/schema';
import { beforeAfterStrings as t } from './strings';
import type { LoadedPhoto } from './usePhotos';

// PHOTO-03.2: painting over the things to clear. A stroke is saved when the brush is lifted.

interface Props { photo: LoadedPhoto; strokes: readonly Stroke[]; size: number; rub: boolean; onStroke: (stroke: Stroke) => void }

const DOTS = 700;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const tidy = (v: number) => Math.round(clamp(v) * 1e4) / 1e4;

export function PaintStage({ photo, strokes, size, rub, onStroke }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState<Stroke | null>(null);
  const [brush, setBrush] = useState<[number, number] | null>(null);
  const tall = Math.round((DOTS * photo.height) / photo.width);
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--tomato-bright').trim();
    g.lineCap = g.lineJoin = 'round';
    for (const s of live ? [...strokes, live] : strokes) {
      g.globalCompositeOperation = s.rub ? 'destination-out' : 'source-over';
      g.lineWidth = s.size * c.width;
      g.beginPath();
      s.points.forEach(([x, y], i) => { if (i) g.lineTo(x * c.width, y * c.height); else { g.moveTo(x * c.width, y * c.height); g.lineTo(x * c.width + 0.01, y * c.height); } });
      g.stroke();
    }
  }, [strokes, live, tall]);

  const place = (e: PointerEvent): [number, number] => { const b = canvas.current!.getBoundingClientRect(); return [tidy((e.clientX - b.left) / b.width), tidy((e.clientY - b.top) / b.height)]; };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    canvas.current!.setPointerCapture(e.pointerId);
    setLive({ rub, size, points: [place(e)] });
  };
  const move = (e: PointerEvent) => {
    const p = place(e);
    setBrush(p);
    // Small steps add nothing but length to the saved room.
    if (live) setLive((s) => { const last = s!.points[s!.points.length - 1]!; return Math.hypot(p[0] - last[0], ((p[1] - last[1]) * photo.height) / photo.width) < size * 0.08 ? s : { ...s!, points: [...s!.points, p] }; });
  };
  const up = () => { if (live) onStroke(live); setLive(null); };
  const key = (e: KeyboardEvent) => {
    const by = e.shiftKey ? 0.005 : 0.02, way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key], at = brush ?? [0.5, 0.5];
    if (way) { e.preventDefault(); e.stopPropagation(); setBrush([tidy(at[0] + way[0]!), tidy(at[1] + way[1]!)]); } else if (e.key === 'Enter') { e.preventDefault(); onStroke({ rub, size, points: [[at[0], at[1]]] }); }
  };
  return (
    <div className="photo-stage" style={{ aspectRatio: `${photo.width} / ${photo.height}`, ['--shape' as string]: photo.width / photo.height }}>
      <img src={photo.url} alt={t.beforeAlt} draggable={false} />
      <canvas ref={canvas} className="photo-stage__paint" width={DOTS} height={tall} tabIndex={0} role="application" aria-label={t.paintStage} data-testid="paint-stage"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setLive(null)} onPointerLeave={() => { if (!live) setBrush(null); }} onKeyDown={key} onFocus={() => setBrush((b) => b ?? [0.5, 0.5])} onBlur={() => setBrush(null)} />
      {brush && <div className="photo-stage__brush" aria-hidden="true" style={{ left: `${brush[0] * 100}%`, top: `${brush[1] * 100}%`, width: `${size * 100}%` }} />}
    </div>
  );
}
