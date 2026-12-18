import type { Product, SampleKind } from '../../../core/product/schema';
import { formatMoney } from '../../../core/money';
import { ANGLED_WASTE, DESIGNS_FOR, finishOf, onEveryWall, WASTE, type Surface } from '../../../core/room/finish';
import { areaOn } from '../../../core/room/finishArea';
import { roomAmount } from '../../../core/room/finishAmount';
import { walls, wallLetter } from '../../../core/room/geometry';
import { LAYING_DIRECTIONS, type RoomFile, type SurfaceFinish, type WallArea } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { AreaFields } from './AreaFields';
import { finishStrings as t } from './strings';
import { TwoTiles } from './TwoTiles';

// FIN-03 / FIN-04: the Wallpaper and Tiles and wood tabs of a wall's, the floor's or the
// ceiling's details, as in the step 3 mockup Keerthi approved (18 December 2026).

export type FinishTab = 'wallpaper' | 'tiles';

interface FinishPanelProps {
  room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'finishes'>;
  surface: Surface;
  /** "wall A", "the floor": how the surface is named in sentences. */
  what: string;
  tab: FinishTab;
  byId: ReadonlyMap<string, Product>;
  samples: readonly Product[];
  thumbs: Record<string, string | null>;
  unitSystem: UnitSystem;
  onChange: (value: SurfaceFinish | undefined, label: string) => void;
  onAllWalls?: (value: SurfaceFinish, label: string) => void;
  /** FIN-04.1: back to this wall alone (the other walls lose it). */
  onOnlyThisWall?: (value: SurfaceFinish, label: string) => void;
  onAddSample: (kind: SampleKind, forSecond?: boolean) => void;
  /** FIN-05.4: Part of this wall (moves this finish into a half-wall area). */
  onPart?: (value: SurfaceFinish, label: string) => void;
  /** FIN-05: the wall's area changed (undefined removes it). */
  onArea?: (value: WallArea | undefined, label: string) => void;
  /** FIN-05.5: This wall, from Part of this wall: the area's finish covers the whole wall. */
  onSpread?: (label: string) => void;
}

/** FIN-03.3: which samples each tab lists on each surface (wood goes on floors). */
export function kindsFor(tab: FinishTab, surface: Surface): SampleKind[] {
  if (tab === 'wallpaper') return ['wallpaper'];
  return surface.kind === 'floor' ? ['tile', 'wood'] : ['tile'];
}

/** The tab a finish of this kind is shown on. */
export const tabOf = (kind: SampleKind | undefined): FinishTab | null => (kind === 'wallpaper' ? 'wallpaper' : kind === 'tile' || kind === 'wood' ? 'tiles' : null);

export function FinishPanel({ room, surface, what, tab, byId, samples, thumbs, unitSystem, onChange, onAllWalls, onOnlyThisWall, onAddSample, onPart, onArea, onSpread }: FinishPanelProps) {
  const kinds = kindsFor(tab, surface);
  const list = samples.filter((p) => p.sample && kinds.includes(p.sample.kind));
  // FIN-05: with part of the wall set aside, the panel works on that area.
  const area = surface.kind === 'wall' ? areaOn(room.finishes, surface.index) : undefined;
  const finish = area ? area.finish : finishOf(room.finishes, surface);
  const set = (value: SurfaceFinish | undefined, label: string) => {
    if (area && onArea) onArea(value ? { ...area, finish: value } : undefined, value ? label : t.areaRemoved(what));
    else onChange(value, label);
  };
  const wall = surface.kind === 'wall' ? walls(room.shape).find((w) => w.index === surface.index) : undefined;
  const product = finish ? byId.get(finish.productId) : undefined;
  const sample = product?.sample ?? null;
  const shownHere = !!sample && kinds.includes(sample.kind);
  const isWall = surface.kind === 'wall';
  const len = (mm: number) => formatLength(mm, unitSystem);
  const everyWall = !area && !!finish && onEveryWall(room.finishes, room, finish);
  const tiles = samples.filter((p) => p.sample?.kind === 'tile' && p.id !== finish?.productId);

  const pick = (p: Product) => {
    if (!p.sample) return;
    const designs = DESIGNS_FOR[p.sample.kind as 'tile' | 'wood' | 'wallpaper'];
    const design = finish && designs.includes(finish.design) ? finish.design : 'straight';
    // A two-tile design keeps its second tile when the first tile changes (unless it is the same tile).
    const second = finish?.second && finish.second.productId !== p.id && p.sample.kind === 'tile' ? finish.second : null;
    set({ productId: p.id, design: second ? 'straight' : design, direction: finish?.direction ?? 'horizontal', second }, t.put(p.name, area ? t.partOf(what) : what));
  };

  return (
    <section className="finish" data-testid="finish-panel">
      <h3 className="label-caps">{t.fromLibrary}</h3>
      <div className="finish__mats">
        {list.map((p) => {
          const thumb = p.photos.front ? thumbs[p.photos.front] : null;
          const s = p.sample!;
          return (
            <button key={p.id} type="button" className="finish__mat" aria-pressed={finish?.productId === p.id} onClick={() => pick(p)}>
              <span className="finish__swatch" style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined} aria-hidden="true" />
              {p.name}
              <small>{t.size(s.kind, len(s.widthMm), len(s.lengthMm), s.repeatMm > 0 ? len(s.repeatMm) : null)}</small>
            </button>
          );
        })}
        <button type="button" className="finish__mat finish__mat--add" onClick={() => onAddSample(kinds[0]!)}>
          {t.addOwn}<small>{t.addOwnNote}</small>
        </button>
      </div>
      {!shownHere && <p className="room-screen__note">{t.pickOne(what)}</p>}
      {shownHere && finish && product && sample && (
        <>
          {isWall && onAllWalls && (
            <>
              <div className="paint__label">{t.where}</div>
              <div className="paint__chips" role="group" aria-label={t.where}>
                <button type="button" className="paint__chip" aria-pressed={!everyWall && !area} onClick={() => { if (area) onSpread?.(t.put(product.name, what)); else if (everyWall) onOnlyThisWall?.(finish, t.put(product.name, what)); }}>{t.thisWall}</button>
                <button type="button" className="paint__chip" aria-pressed={everyWall} onClick={() => { if (!everyWall) onAllWalls(finish, t.putAll(product.name)); }}>{t.allWalls}</button>
                {onPart && <button type="button" className="paint__chip" aria-pressed={!!area} onClick={() => { if (!area) onPart(finish, t.put(product.name, t.partOf(what))); }}>{t.partOfWall}</button>}
              </div>
            </>
          )}
          {area && wall && onArea && <AreaFields area={area} wallLengthMm={wall.lengthMm} ceilingMm={room.ceilingMm} unitSystem={unitSystem} onChange={(a) => onArea(a, t.areaResized(what))} />}
          <div className="paint__label">{t.design}</div>
          <div className="paint__chips" role="group" aria-label={t.design}>
            {DESIGNS_FOR[sample.kind as 'tile' | 'wood' | 'wallpaper'].map((d) => (
              <button key={d} type="button" className="paint__chip finish__design" aria-pressed={finish.design === d && !finish.second} onClick={() => set({ ...finish, design: d, second: null }, t.laid(what))}>
                <DesignIcon design={d} />{t.designs[d]}
              </button>
            ))}
          </div>
          {sample.kind !== 'wallpaper' && (
            <div className="paint__chips" role="group" aria-label={t.direction}>
              {LAYING_DIRECTIONS.map((d) => (
                <button key={d} type="button" className="paint__chip" aria-pressed={finish.direction === d} onClick={() => set({ ...finish, direction: d }, t.laid(what))}>{t.directions[d]}</button>
              ))}
            </div>
          )}
          {sample.kind === 'tile' && (
            <TwoTiles finish={finish} others={tiles} byId={byId} thumbs={thumbs} onChange={(v) => set(v, t.twoLaid(what))} onAddTile={() => onAddSample('tile', true)} />
          )}
          <Amount room={room} finish={finish} product={product} byId={byId} />
          {finish.second && byId.get(finish.second.productId)?.sample && <Amount room={room} finish={finish} product={byId.get(finish.second.productId)!} byId={byId} />}
          <div className="paint__buttons">
            <Button variant="quiet" onClick={() => set(undefined, t.takenOff(what))}>{t.takeOff}</Button>
          </div>
        </>
      )}
    </section>
  );
}

/** FIN-03.4 / FIN-04.5: how much of one sample to buy, for every place in the room it is used. */
function Amount({ room, product, byId }: { room: FinishPanelProps['room']; finish: SurfaceFinish; product: Product; byId: ReadonlyMap<string, Product> }) {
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
