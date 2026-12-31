import type { PointerEvent } from 'react';
import { cornerOutline } from '../core/product/corner';
import type { ShownProduct } from '../core/room/products';

interface PlanProductsProps {
  products: readonly ShownProduct[];
  selected: string | null;
  onPointerDown?: (id: string, e: PointerEvent<SVGElement>) => void;
  onKeySelect?: (id: string) => void;
}

// PROD-02.4: each product shows on the plan as its real footprint, turned as it stands, with
// its top photo when it has one. A thicker line marks its front. SVG y points down, so the
// footprint is drawn at (x, -y) and turned by -turnDeg (anticlockwise on the plan).
export function PlanProducts({ products, selected, onPointerDown, onKeySelect }: PlanProductsProps) {
  // Rugs first, so everything else sits on top of them; then lower before higher, so a vase
  // on a table is drawn over the table and can be clicked (PLACE-09.4).
  const ordered = [...products].sort((a, b) => Number(b.flat) - Number(a.flat) || a.fromFloorMm - b.fromFloorMm);
  return (
    <g className="plan__products">
      {ordered.map((p) => {
        const w = p.widthMm;
        const d = p.depthMm;
        const font = Math.max(90, Math.min(180, w / 7));
        const isSel = p.id === selected;
        return (
          <g
            key={p.id}
            className={`plan__product${isSel ? ' is-selected' : ''}${p.flat ? ' is-flat' : ''}${p.warned ? ' is-warned' : ''}`}
            transform={`translate(${p.xMm} ${-p.yMm}) rotate(${-p.turnDeg})`}
            onPointerDown={onPointerDown ? (e) => onPointerDown(p.id, e) : undefined}
            onKeyDown={onKeySelect ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onKeySelect(p.id); } } : undefined}
            tabIndex={onKeySelect ? 0 : undefined}
            role={onKeySelect ? 'button' : undefined}
            aria-label={p.name}
            aria-pressed={onKeySelect ? isSel : undefined}
            data-testid="plan-product"
          >
            {p.round
              ? <ellipse rx={w / 2} ry={d / 2} className="plan__product-shape" />
              // VIEW-05.19e: an L-shaped sofa covers only its L. Its own z (towards the front) is down the screen here.
              : p.corner ? <polygon points={cornerOutline(p, p.corner).map((c) => c.join(',')).join(' ')} className="plan__product-shape" />
              : <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={Math.min(40, w / 10)} className="plan__product-shape" />}
            {p.pictures.top && <image href={p.pictures.top} x={-w / 2} y={-d / 2} width={w} height={d} preserveAspectRatio="xMidYMid slice" opacity={0.9} />}
            {!p.round && !p.corner && <line x1={-w / 2 + 20} y1={d / 2 - 25} x2={w / 2 - 20} y2={d / 2 - 25} className="plan__product-front" />}
            {p.flowers && <PlanFlower hex={p.flowers.hex} acrossMm={Math.min(w, d)} />}
            {!p.pictures.top && w > font * 3 && d > font * 1.4 && (
              <text className="plan__product-name" y={p.corner ? (p.corner.seatDepthMm - d) / 2 : undefined} fontSize={font} textAnchor="middle" dominantBaseline="middle">{shortName(p.name, w / (font * 0.6))}</text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** PLACE-11.3b: a small flower in the vase's middle, in the flowers' colour. Clicks go to the vase. */
function PlanFlower({ hex, acrossMm }: { hex: string; acrossMm: number }) {
  const r = acrossMm * 0.15;
  return (
    <g className="plan__flower" data-testid="plan-flower">
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} r={r} cx={r * 1.25 * Math.sin((a * Math.PI) / 180)} cy={-r * 1.25 * Math.cos((a * Math.PI) / 180)} fill={hex} />)}
      <circle r={r * 0.6} className="plan__flower-middle" />
    </g>
  );
}

/** As much of the name as fits, ending with "…" if cut. */
function shortName(name: string, maxChars: number): string {
  const n = Math.max(3, Math.floor(maxChars));
  return name.length <= n ? name : `${name.slice(0, n - 1).trimEnd()}…`;
}
