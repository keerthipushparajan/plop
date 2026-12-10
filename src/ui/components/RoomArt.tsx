import './room-art.css';

/** A little drawn room in one of four colourways; stands in until a project has room photos. */
export function RoomArt({ colourway }: { colourway: number }) {
  return (
    <svg className={`room-art room-art--${colourway % 4}`} viewBox="0 0 240 180" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect className="room-art__wall" width="240" height="180" />
      <path className="room-art__floor" d="M0 128h240v52H0z" />
      <path className="room-art__line" d="M0 128h240" />
      <rect className="room-art__window" x="138" y="26" width="64" height="70" rx="3" />
      <path className="room-art__line" d="M170 26v70M138 61h64" />
      <rect className="room-art__sofa" x="30" y="92" width="96" height="40" rx="10" />
      <rect className="room-art__sofa room-art__sofa-back" x="38" y="78" width="80" height="24" rx="8" />
      <path className="room-art__leg" d="M36 132v10M120 132v10M216 118v14" />
      <circle className="room-art__plant" cx="216" cy="104" r="14" />
      <rect className="room-art__pot" x="206" y="128" width="20" height="14" rx="2" />
      <path className="room-art__line room-art__squiggle" d="M60 40 q8 -8 16 0 t16 0" />
    </svg>
  );
}
