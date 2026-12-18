import { useState } from 'react';
import type { Product } from '../../../core/product/schema';
import { TWO_TILE_PATTERNS, type SurfaceFinish, type TwoTilePattern } from '../../../core/room/schema';
import { finishStrings as t } from './strings';

// FIN-04.3 / FIN-04.4: Two tiles in one design, as in the step 3 mockup: Just this one,
// Checkerboard or Border, and the second tile with a Change button that lists the other tiles.

interface TwoTilesProps {
  finish: SurfaceFinish;
  /** The other tiles in the library (not the first tile). */
  others: readonly Product[];
  byId: ReadonlyMap<string, Product>;
  thumbs: Record<string, string | null>;
  onChange: (value: SurfaceFinish) => void;
  onAddTile: () => void;
}

export function TwoTiles({ finish, others, byId, thumbs, onChange, onAddTile }: TwoTilesProps) {
  const [changing, setChanging] = useState(false);
  const second = finish.second ? byId.get(finish.second.productId) : undefined;
  const thumbOf = (p: Product | undefined) => (p?.photos.front ? thumbs[p.photos.front] ?? null : null);
  const choose = (pattern: TwoTilePattern | null) => {
    if (!pattern) { onChange({ ...finish, second: null }); return; }
    const productId = finish.second?.productId ?? others[0]?.id;
    if (!productId) { onAddTile(); return; }
    // FIN-04.4: two-tile designs are laid straight.
    onChange({ ...finish, design: 'straight', second: { productId, pattern } });
  };
  return (
    <>
      <div className="paint__label">{t.twoTiles}</div>
      <div className="paint__chips" role="group" aria-label={t.twoTiles}>
        <button type="button" className="paint__chip" aria-pressed={!finish.second} onClick={() => choose(null)}>{t.justThisOne}</button>
        {TWO_TILE_PATTERNS.map((p) => (
          <button key={p} type="button" className="paint__chip" aria-pressed={finish.second?.pattern === p} onClick={() => choose(p)}>{t.patterns[p]}</button>
        ))}
      </div>
      {finish.second && (
        <div className="finish__second" data-testid="second-tile">
          <span className="finish__swatch finish__swatch--small" style={thumbOf(second) ? { backgroundImage: `url("${thumbOf(second)}")` } : undefined} aria-hidden="true" />
          <span><b>{second?.name ?? t.missingTile}</b><br />{t.secondNote[finish.second.pattern]}</span>
          <button type="button" className="finish__link" aria-expanded={changing} onClick={() => setChanging(!changing)}>{t.change}</button>
        </div>
      )}
      {finish.second && changing && (
        <div className="finish__mats" role="group" aria-label={t.secondTile}>
          {others.map((p) => (
            <button key={p.id} type="button" className="finish__mat" aria-pressed={finish.second?.productId === p.id}
              onClick={() => { onChange({ ...finish, second: { productId: p.id, pattern: finish.second!.pattern } }); setChanging(false); }}>
              <span className="finish__swatch" style={thumbOf(p) ? { backgroundImage: `url("${thumbOf(p)}")` } : undefined} aria-hidden="true" />
              {p.name}
            </button>
          ))}
          <button type="button" className="finish__mat finish__mat--add" onClick={onAddTile}>{t.addOwn}<small>{t.addOwnNote}</small></button>
        </div>
      )}
    </>
  );
}
