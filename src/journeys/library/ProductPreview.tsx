import type { UnitSystem } from '../../core/settings';
import { formatLength } from '../../core/units';
import { addProductStrings as t } from './strings';

interface ProductPreviewProps {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  round: boolean;
  front: string | null;
  unitSystem: UnitSystem;
}

const PERSON_MM = 1700;

// PROD-02.1 / PROD-02.5: the product drawn to scale beside a dotted 1.7 m person. Cabinet
// projection: the front face stays a true rectangle, so the front photo sits on it as taken;
// depth goes up and to the right at half scale.
export function ProductPreview({ widthMm, depthMm, heightMm, round, front, unitSystem }: ProductPreviewProps) {
  const k = Math.min(260 / (widthMm + depthMm * 0.5 + 600), 300 / Math.max(heightMm + depthMm * 0.35, PERSON_MM));
  const fw = widthMm * k, fh = heightMm * k, dx = depthMm * k * 0.5, dy = -depthMm * k * 0.35;
  const x0 = 80, y0 = 360;
  const personX = x0 + fw + dx + 30 + 225 * k;
  const len = (mm: number) => formatLength(mm, unitSystem);
  return (
    <svg className="product-preview" viewBox="0 0 480 420" role="img" aria-label={t.previewLabel(len(widthMm), len(depthMm), len(heightMm))}>
      <rect x="0" y={y0} width="480" height="40" className="product-preview__floor" />
      {round ? (
        <>
          <rect x={x0} y={y0 - fh + dy / 2} width={fw + dx} height={fh} className="product-preview__side" />
          <ellipse cx={x0 + (fw + dx) / 2} cy={y0 - fh + dy / 2} rx={(fw + dx) / 2} ry={Math.max(4, -dy / 2)} className="product-preview__top" />
          <ellipse cx={x0 + (fw + dx) / 2} cy={y0 + dy / 2} rx={(fw + dx) / 2} ry={Math.max(4, -dy / 2)} className="product-preview__edge" />
        </>
      ) : (
        <>
          <path d={`M${x0} ${y0 - fh} l${dx} ${dy} h${fw} l${-dx} ${-dy} z`} className="product-preview__top" />
          <path d={`M${x0 + fw} ${y0} l${dx} ${dy} v${-fh} l${-dx} ${-dy} z`} className="product-preview__side" />
          <rect x={x0} y={y0 - fh} width={fw} height={fh} className="product-preview__front" />
        </>
      )}
      {front ? (
        <image href={front} x={x0} y={y0 - fh + (round ? dy / 2 : 0)} width={round ? fw + dx : fw} height={fh} preserveAspectRatio="none" />
      ) : (
        <text x={x0 + fw / 2} y={y0 - fh / 2} textAnchor="middle" className="product-preview__note">{fh > 40 && fw > 110 ? t.frontGoesHere : ''}</text>
      )}
      <g className="product-preview__dims">
        <text x={x0 + fw / 2} y={y0 + 24} textAnchor="middle">{len(widthMm)}</text>
        <text x={x0 - 8} y={y0 - fh / 2} textAnchor="end">{len(heightMm)}</text>
        {!round && <text x={x0 + fw + dx / 2 + 8} y={y0 + dy / 2 + 4}>{len(depthMm)}</text>}
      </g>
      <g transform={`translate(${personX} ${y0})`} className="product-preview__person">
        <rect x={-225 * k} y={-PERSON_MM * k} width={450 * k} height={PERSON_MM * k} rx={100 * k} />
        <text x="0" y={-PERSON_MM * k - 8} textAnchor="middle">{t.person}</text>
      </g>
    </svg>
  );
}
