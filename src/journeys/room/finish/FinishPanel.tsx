import type { Product, SampleKind } from '../../../core/product/schema';
import { formatMoney } from '../../../core/money';
import { ANGLED_WASTE, DESIGNS_FOR, WASTE } from '../../../core/room/finish';
import type { SurfaceTarget } from '../../../core/room/onSurface';
import { roomAmount } from '../../../core/room/finishAmount';
import { walls, wallLetter } from '../../../core/room/geometry';
import { LAYING_DIRECTIONS, type RoomFile, type SurfaceFinish, type WallArea } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Fold } from '../../../ui/components/Fold';
import { AreaFields } from './AreaFields';
import { AddOwnCard, SampleCard } from './SampleCard';
import { finishStrings as t } from './strings';
import { TwoTiles } from './TwoTiles';

// FIN-03 / FIN-04: what goes under Where and what's on it now for Wallpaper, and Tiles and wood:
// the library's samples, how much of the wall, the laying design, and how much to buy.

interface FinishPanelProps {
  room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'finishes'>;
  target: SurfaceTarget;
  /** "wall A", "the floor", "all walls": how it is named in sentences. */
  what: string;
  tool: 'wallpaper' | 'tiles';
  /** The finish there now: the part's on a wall with a part set aside; undefined when the walls differ. */
  finish: SurfaceFinish | undefined;
  /** FIN-05: the wall's area with its own finish. */
  area: WallArea | undefined;
  byId: ReadonlyMap<string, Product>;
  samples: readonly Product[];
  thumbs: Record<string, string | null>;
  unitSystem: UnitSystem;
  onChange: (value: SurfaceFinish, label: string) => void;
  onAddSample: (kind: SampleKind, forSecond?: boolean) => void;
  /** FIN-05.4: moves this finish into a half-wall area. */
  onPart: (value: SurfaceFinish, label: string) => void;
  /** FIN-05: the area's size or place changed. */
  onArea: (value: WallArea, label: string) => void;
  /** FIN-05.5: the area's finish covers the whole wall. */
  onSpread: (label: string) => void;
}

/** FIN-03.3: which samples each tool lists on each surface (wood goes on floors). */
export function kindsFor(tool: 'wallpaper' | 'tiles', target: SurfaceTarget): SampleKind[] {
  if (tool === 'wallpaper') return ['wallpaper'];
  return target.kind === 'floor' ? ['tile', 'wood'] : ['tile'];
}

export function FinishPanel({ room, target, what, tool, finish, area, byId, samples, thumbs, unitSystem, onChange, onAddSample, onPart, onArea, onSpread }: FinishPanelProps) {
  const kinds = kindsFor(tool, target);
  const list = samples.filter((p) => p.sample && kinds.includes(p.sample.kind));
  const wall = target.kind === 'wall' ? walls(room.shape).find((w) => w.index === target.index) : undefined;
  const product = finish ? byId.get(finish.productId) : undefined;
  const sample = product?.sample ?? null;
  const shownHere = !!sample && kinds.includes(sample.kind);
  const len = (mm: number) => formatLength(mm, unitSystem);
  const tiles = samples.filter((p) => p.sample?.kind === 'tile' && p.id !== finish?.productId);

  const pick = (p: Product) => {
    if (!p.sample) return;
    const designs = DESIGNS_FOR[p.sample.kind as 'tile' | 'wood' | 'wallpaper'];
    const design = finish && designs.includes(finish.design) ? finish.design : 'straight';
    // A two-tile design keeps its second tile when the first tile changes (unless it is the same tile).
    const second = finish?.second && finish.second.productId !== p.id && p.sample.kind === 'tile' ? finish.second : null;
    onChange({ productId: p.id, design: second ? 'straight' : design, direction: finish?.direction ?? 'horizontal', second }, t.put(p.name, area ? t.partOf(what) : what));
  };

  return (
    <section className="tool-panel" data-testid="finish-panel">
      <div className="tool-step">
        <h3>{t.fromLibrary}</h3>
        <div className="finish__mats">
          {list.map((p) => {
            const s = p.sample!;
            return (
              <SampleCard key={p.id} name={p.name} note={t.size(s.kind, len(s.widthMm), len(s.lengthMm), s.repeatMm > 0 ? len(s.repeatMm) : null)}
                thumb={p.photos.front ? thumbs[p.photos.front] : null} chosen={finish?.productId === p.id} onPick={() => pick(p)} />
            );
          })}
          <AddOwnCard note={t.addOwnNote} onAdd={() => onAddSample(kinds[0]!)} />
        </div>
        {!shownHere && <p className="room-screen__note">{t.pickOne(what)}</p>}
      </div>
      {shownHere && finish && product && sample && (
        <>
          {wall && (
            <div className="tool-step">
              <h3>{t.howMuchOfWall}</h3>
              <div className="paint__chips" role="group" aria-label={t.howMuchOfWall}>
                <button type="button" className="paint__chip" aria-pressed={!area} onClick={() => { if (area) onSpread(t.put(product.name, what)); }}>{t.wholeWall}</button>
                <button type="button" className="paint__chip" aria-pressed={!!area} onClick={() => { if (!area) onPart(finish, t.put(product.name, t.partOf(what))); }}>{t.partOfIt}</button>
              </div>
              {area && <AreaFields area={area} wallLengthMm={wall.lengthMm} ceilingMm={room.ceilingMm} unitSystem={unitSystem} onChange={(a) => onArea(a, t.areaResized(what))} />}
            </div>
          )}
          <div className="tool-step">
            <h3>{t.design}</h3>
            <div className="paint__chips" role="group" aria-label={t.design}>
              {DESIGNS_FOR[sample.kind as 'tile' | 'wood' | 'wallpaper'].map((d) => (
                <button key={d} type="button" className="paint__chip finish__design" aria-pressed={finish.design === d && !finish.second} onClick={() => onChange({ ...finish, design: d, second: null }, t.laid(what))}>
                  <DesignIcon design={d} />{t.designs[d]}
                </button>
              ))}
            </div>
            {sample.kind !== 'wallpaper' && (
              <div className="paint__chips" role="group" aria-label={t.direction}>
                {LAYING_DIRECTIONS.map((d) => (
                  <button key={d} type="button" className="paint__chip" aria-pressed={finish.direction === d} onClick={() => onChange({ ...finish, direction: d }, t.laid(what))}>{t.directions[d]}</button>
                ))}
              </div>
            )}
          </div>
          {sample.kind === 'tile' && (
            <TwoTiles finish={finish} others={tiles} byId={byId} thumbs={thumbs} onChange={(v) => onChange(v, t.twoLaid(what))} onAddTile={() => onAddSample('tile', true)} />
          )}
          <HowMuch room={room} finish={finish} product={product} byId={byId} />
        </>
      )}
    </section>
  );
}

/** FIN-03.4: the amounts, folded away with the headline on the fold itself. */
function HowMuch({ room, finish, product, byId }: { room: FinishPanelProps['room']; finish: SurfaceFinish; product: Product; byId: ReadonlyMap<string, Product> }) {
  const second = finish.second ? byId.get(finish.second.productId) : undefined;
  const a = roomAmount(room, product.id, product.sample!, (id) => byId.get(id)?.sample ?? undefined, product.price?.minor ?? null);
  const pieces = product.sample!.kind === 'wallpaper' ? t.rolls(a.pieces) : a.boxes !== null ? t.boxCount(a.boxes) : t.tiles(a.pieces, product.sample!.kind === 'wood');
  return (
    <Fold id="how-much" title={t.howMuch} summary={second?.sample ? undefined : pieces}>
      <Amount room={room} product={product} byId={byId} />
      {second?.sample && <Amount room={room} product={second} byId={byId} />}
    </Fold>
  );
}

/** FIN-03.4 / FIN-04.5: how much of one sample to buy, for every place in the room it is used. */
function Amount({ room, product, byId }: { room: FinishPanelProps['room']; product: Product; byId: ReadonlyMap<string, Product> }) {
  const sample = product.sample!;
  const a = roomAmount(room, product.id, sample, (id) => byId.get(id)?.sample ?? undefined, product.price?.minor ?? null);
  const letters = a.use.walls.map(wallLetter);
  const parts = a.use.areaWalls.map(wallLetter);
  const where = [letters.length ? t.wallList(letters) : null, parts.length ? t.partList(parts) : null, a.use.floor ? t.theFloor : null, a.use.ceiling ? t.theCeiling : null].filter(Boolean).join(' and ');
  const wood = sample.kind === 'wood';
  const angled = a.use.designs.some((d) => d === 'herringbone' || d === 'diagonal');
  const named = (n: string) => (sample.kind === 'tile' ? `${n} ${t.ofName(product.name)}` : n);
  const head = sample.kind === 'wallpaper' ? t.rolls(a.pieces) : a.boxes !== null ? t.boxes(a.boxes, named(t.tiles(a.pieces, wood))) : named(t.tiles(a.pieces, wood));
  const note = sample.kind === 'wallpaper' ? t.rollsNote(where, a.drops ?? 0) : t.tilesNote(where, (a.areaMm2 / 1e6).toFixed(1), Math.round((angled ? ANGLED_WASTE : WASTE) * 100));
  const cost = product.price && a.costMinor !== null ? t.cost(formatMoney({ minor: a.costMinor, currency: product.price.currency }), formatMoney(product.price), t.priceUnits[sample.priceFor]) : '';
  return <p className="paint__qty" data-testid="finish-amount"><b>{head}</b>{note}{cost}</p>;
}

/** Small drawings of each laying design, as in the mockup. */
function DesignIcon({ design }: { design: SurfaceFinish['design'] }) {
  const paths: Record<SurfaceFinish['design'], string> = {
    straight: 'M1 1h14v14H1zM8 1v14M1 8h14',
    brick: 'M1 1h14v14H1zM1 5.5h14M1 10.5h14M8 1v4.5M4.5 5.5v5M11.5 5.5v5M8 10.5V15',
    herringbone: 'M2 14l6-6 6 6M2 8l6-6 6 6M5 11l3 3M11 11l-3 3M5 5l3 3M11 5l-3 3',
    diagonal: 'M8 1l7 7-7 7-7-7zM4.5 4.5l7 7M11.5 4.5l-7 7',
    halfDrop: 'M1 1h14v14H1zM8 1v14M1 6h7M8 10h7',
  };
  return <svg className="finish__icon" viewBox="0 0 16 16" aria-hidden="true"><path d={paths[design]} /></svg>;
}
