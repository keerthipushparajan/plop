import { bounds, floorOutline, wallLetter, walls } from '../../../core/room/geometry';
import type { PhotoCamera } from '../../../core/photo/match';
import { onPhoto } from '../../../core/photo/match';
import { placeOf, roomLines, type RoomForPhotos } from '../../../core/photo/spots';
import { linePoints } from './PhotoStage';
import { beforeAfterStrings as t } from './strings';

const BOX = { width: 300, height: 170 };

/** PHOTO-01.5: a little drawing of the room as the photo sees it, with the spot to look for ringed. */
export function SpotSketch({ room, facing, spot, name }: { room: RoomForPhotos; facing: number; spot: string; name: string }) {
  const w = walls(room.shape)[facing], place = placeOf(room, spot);
  if (!w || !place) return null;
  const mid = [(w.start[0] + w.end[0]) / 2, (w.start[1] + w.end[1]) / 2] as const;
  const deep = Math.max(...floorOutline(room.shape).map((p) => (p[0] - mid[0]) * w.inward[0] + (p[1] - mid[1]) * w.inward[1]));
  // Back far enough to see the near ends of the side walls too.
  const back = deep + Math.max(room.ceilingMm, w.lengthMm) * 1.35;
  const camera: PhotoCamera = {
    at: [mid[0] + w.inward[0] * back, mid[1] + w.inward[1] * back, room.ceilingMm * 0.62], pitchDeg: -3, rollDeg: 0,
    turnDeg: (Math.atan2(-w.inward[1], -w.inward[0]) * 180) / Math.PI, focalPx: (BOX.height * 0.88 * (back - deep)) / Math.max(room.ceilingMm, w.lengthMm * 0.62),
  };
  const p = onPhoto(camera, BOX, place);
  return (
    <svg className="room-sketch" viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={t.spotAlt(name)}>
      {roomLines(room).map((l, i) => { const points = linePoints(camera, BOX, l); return points && <polyline key={i} points={points} />; })}
      {p && <><circle cx={p[0]} cy={p[1]} r={11} className="room-sketch__ring" /><circle cx={p[0]} cy={p[1]} r={4.5} className="room-sketch__dot" /></>}
    </svg>
  );
}

/** The room from above, to say which wall a photo looks at. */
export function PlanSketch({ room, on, onPick }: { room: RoomForPhotos; on: number | null; onPick: (wall: number) => void }) {
  const ws = walls(room.shape), b = bounds(floorOutline(room.shape)), size = Math.max(b.maxX - b.minX, b.maxY - b.minY), pad = size * 0.14;
  return (
    <svg className="room-sketch" viewBox={`${b.minX - pad} ${-b.maxY - pad} ${b.maxX - b.minX + pad * 2} ${b.maxY - b.minY + pad * 2}`} role="img" aria-label={t.planAlt}>
      {ws.map((w) => (
        <g key={w.index} className={`room-sketch__wall${on === w.index ? ' is-on' : ''}`} onClick={() => onPick(w.index)}>
          <line x1={w.start[0]} y1={-w.start[1]} x2={w.end[0]} y2={-w.end[1]} />
          <text x={(w.start[0] + w.end[0]) / 2 + w.inward[0] * size * 0.1} y={-((w.start[1] + w.end[1]) / 2 + w.inward[1] * size * 0.1)} fontSize={size * 0.11}>{wallLetter(w.index)}</text>
        </g>
      ))}
    </svg>
  );
}
