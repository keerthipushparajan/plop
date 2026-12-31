import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Frame } from '../../../core/photo/frame';
import { onPhoto, type PhotoCamera, type Place } from '../../../core/photo/match';
import type { PhotoMark } from '../../../core/photo/check';
import { beforeAfterStrings as t } from './strings';
import type { LoadedPhoto } from './usePhotos';

// PHOTO-01: the photo itself, with the marks, the room's lines and the "in front" shape on top.
// Everything on it is in the photo's own dots; `k` turns screen sizes into those.

interface Props {
  photo: LoadedPhoto;
  /** The spot being asked for, if any: the next click marks it. */
  asking: string | null;
  marks: readonly PhotoMark[];
  wrong: readonly string[];
  nameOf: (spot: string) => string;
  camera: PhotoCamera | null;
  lines: readonly [Place, Place][];
  onMark: (spot: string, x: number, y: number) => void;
  /** Set while the shape of what is in front is being drawn. */
  frame: Frame | null;
  onFrame: (frame: Frame) => void;
}

const LOUPE = 168, ZOOM = 4;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** A line in the room as it bends out of view: only the part in front of the camera. */
export function linePoints(camera: PhotoCamera, size: { width: number; height: number }, [a, b]: readonly [Place, Place]): string {
  const out: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const p = onPhoto(camera, size, a.map((v, j) => v + ((b[j]! - v) * i) / 24) as unknown as Place);
    if (p && Math.abs(p[0]) < size.width * 9 && Math.abs(p[1]) < size.height * 9) out.push(`${p[0].toFixed(1)},${p[1].toFixed(1)}`);
  }
  return out.length > 1 ? out.join(' ') : '';
}

export function PhotoStage({ photo, asking, marks, wrong, nameOf, camera, lines, onMark, frame, onFrame }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [k, setK] = useState(4);
  useEffect(() => {
    const el = svg.current!, seen = new ResizeObserver(() => { if (el.clientWidth) setK(photo.width / el.clientWidth); });
    seen.observe(el);
    return () => seen.disconnect();
  }, [photo.width]);
  // Something being dragged: a mark (by its spot) or a dot of the shape (by its place in it).
  const [drag, setDrag] = useState<{ spot: string } | { dot: number; frame: Frame } | null>(null);
  const [spotAt, setSpotAt] = useState<[number, number] | null>(null);
  const [look, setLook] = useState<[number, number] | null>(null);
  useEffect(() => { setLook(null); }, [asking, frame === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const { width: w, height: h } = photo;
  const place = (e: PointerEvent): [number, number] => { const b = svg.current!.getBoundingClientRect(); return [clamp((e.clientX - b.left) / b.width), clamp((e.clientY - b.top) / b.height)]; };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const el = (e.target as Element).closest<SVGElement>('[data-spot], [data-dot], [data-between]'), p = place(e);
    const { spot, dot, between } = el?.dataset ?? {};
    if (frame) {
      if (dot !== undefined) setDrag({ dot: Number(dot), frame });
      else if (between !== undefined) { const n = Number(between) + 1; setDrag({ dot: n, frame: [...frame.slice(0, n), p, ...frame.slice(n)] }); } else return;
    } else {
      const chosen = spot ?? asking;
      if (!chosen) return;
      setDrag({ spot: chosen });
    }
    svg.current!.setPointerCapture(e.pointerId);
    setSpotAt(p); setLook(p);
  };
  const move = (e: PointerEvent) => { const p = place(e); if (drag) setSpotAt(p); if (drag || asking) setLook(p); };
  const up = () => {
    if (!drag || !spotAt) return;
    if ('spot' in drag) onMark(drag.spot, spotAt[0], spotAt[1]);
    else onFrame(drag.frame.map((p, i) => (i === drag.dot ? spotAt : p)));
    setDrag(null); setSpotAt(null); setLook(null);
  };
  /** Arrow keys move by a hundredth of the photo, or a thousandth with Shift. */
  const step = (e: KeyboardEvent): [number, number] | null => {
    const by = e.shiftKey ? 0.001 : 0.01, way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
    if (way) { e.preventDefault(); e.stopPropagation(); }
    return (way as [number, number] | undefined) ?? null;
  };
  const stageKey = (e: KeyboardEvent) => {
    if (e.target !== svg.current || !asking) return;
    const way = step(e), from = look ?? [0.5, 0.5];
    if (way) setLook([clamp(from[0] + way[0]), clamp(from[1] + way[1])]);
    else if (e.key === 'Enter') { e.preventDefault(); onMark(asking, from[0], from[1]); }
  };

  const shownFrame = drag && 'dot' in drag && spotAt ? drag.frame.map((p, i) => (i === drag.dot ? spotAt : p) as [number, number]) : frame;
  const xy = (p: readonly [number, number]) => `${p[0] * w},${p[1] * h}`;
  const shownMarks = drag && 'spot' in drag && spotAt ? [...marks.filter((m) => m.spot !== drag.spot), { spot: drag.spot, x: spotAt[0], y: spotAt[1] }] : marks;
  const scale = ZOOM / k;
  return (
    <div className={`photo-stage${asking && !frame ? ' is-asking' : ''}`} style={{ aspectRatio: `${w} / ${h}`, ['--shape' as string]: w / h }}>
      <img src={photo.url} alt={t.beforeAlt} draggable={false} />
      <svg ref={svg} viewBox={`0 0 ${w} ${h}`} role="group" aria-label={t.stage} tabIndex={asking ? 0 : -1} data-testid="photo-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => { if (!drag) setLook(null); }} onKeyDown={stageKey}>
        {!frame && camera && ['photo-stage__under', 'photo-stage__line'].map((c) => lines.map((l, i) => { const points = linePoints(camera, photo, l); return points && <polyline key={`${c}${i}`} className={c} points={points} />; }))}
        {!frame && shownMarks.map((m) => (
          <circle key={m.spot} data-spot={m.spot} className={`photo-stage__mark${wrong.includes(m.spot) ? ' is-wrong' : ''}`} cx={m.x * w} cy={m.y * h} r={8 * k} tabIndex={0} role="button" aria-label={t.dot(nameOf(m.spot))}
            onKeyDown={(e) => { const way = step(e); if (way) onMark(m.spot, clamp(m.x + way[0]), clamp(m.y + way[1])); }} />
        ))}
        {shownFrame && (<>
          <path className="photo-stage__front" fillRule="evenodd" d={`M0 0H${w}V${h}H0Z M${shownFrame.map(xy).join('L')}Z`} />
          <polygon className="photo-stage__edge" points={shownFrame.map(xy).join(' ')} />
          {!drag && shownFrame.map((a, i) => { const b = shownFrame[(i + 1) % shownFrame.length]!; return Math.hypot((a[0] - b[0]) * w, (a[1] - b[1]) * h) > 60 * k && <circle key={`b${i}`} data-between={i} className="photo-stage__between" cx={((a[0] + b[0]) / 2) * w} cy={((a[1] + b[1]) / 2) * h} r={5 * k} />; })}
          {shownFrame.map((p, i) => (
            <circle key={i} data-dot={i} className="photo-stage__dot" cx={p[0] * w} cy={p[1] * h} r={9 * k} tabIndex={0} role="button" aria-label={t.frameDot(i + 1)}
              onKeyDown={(e) => { const way = step(e); if (way) onFrame(shownFrame.map((q, j) => (j === i ? [clamp(q[0] + way[0]), clamp(q[1] + way[1])] : q))); }} />
          ))}
        </>)}
      </svg>
      {look && <div className="photo-stage__loupe" aria-hidden="true" style={{ left: `${look[0] * 100}%`, top: `${look[1] * 100}%`, ['--flip' as string]: look[0] > 0.5 ? -1 : 1, backgroundImage: `url(${photo.url})`, backgroundSize: `${w * scale}px ${h * scale}px`, backgroundPosition: `${LOUPE / 2 - 3 - look[0] * w * scale}px ${LOUPE / 2 - 3 - look[1] * h * scale}px` }} />}
    </div>
  );
}
