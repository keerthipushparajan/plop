import type { Product, SampleKind } from '../../../core/product/schema';
import { formatMoney } from '../../../core/money';
import { amountFor, ANGLED_WASTE, DESIGNS_FOR, finishOf, onEveryWall, WASTE, type Surface } from '../../../core/room/finish';
import { wallLetter } from '../../../core/room/geometry';
import { LAYING_DIRECTIONS, type RoomFile, type SurfaceFinish } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { finishStrings as t } from './strings';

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
  onAddSample: (kind: SampleKind) => void;
}

/** FIN-03.3: which samples each tab lists on each surface (wood goes on floors). */
export function kindsFor(tab: FinishTab, surface: Surface): SampleKind[] {
  if (tab === 'wallpaper') return ['wallpaper'];
  return surface.kind === 'floor' ? ['tile', 'wood'] : ['tile'];
}

/** The tab a finish of this kind is shown on. */
export const tabOf = (kind: SampleKind | undefined): FinishTab | null => (kind === 'wallpaper' ? 'wallpaper' : kind === 'tile' || kind === 'wood' ? 'tiles' : null);

export function FinishPanel({ room, surface, what, tab, byId, samples, thumbs, unitSystem, onChange, onAllWalls, onOnlyThisWall, onAddSample }: FinishPanelProps) {
  const kinds = kindsFor(tab, surface);
  const list = samples.filter((p) => p.sample && kinds.includes(p.sample.kind));
  const finish = finishOf(room.finishes, surface);
  const product = finish ? byId.get(finish.productId) : undefined;
  const sample = product?.sample ?? null;
  const shownHere = !!sample && kinds.includes(sample.kind);
  const isWall = surface.kind === 'wall';
  const len = (mm: number) => formatLength(mm, unitSystem);
  const everyWall = !!finish && onEveryWall(room.finishes, room, finish);

  const pick = (p: Product) => {
    if (!p.sample) return;
    const designs = DESIGNS_FOR[p.sample.kind as 'tile' | 'wood' | 'wallpaper'];
    const design = finish && designs.includes(finish.design) ? finish.design : 'straight';
    onChange({ productId: p.id, design, direction: finish?.direction ?? 'horizontal' }, t.put(p.name, what));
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
                <button type="button" className="paint__chip" aria-pressed={!everyWall} onClick={() => { if (everyWall) onOnlyThisWall?.(finish, t.put(product.name, what)); }}>{t.thisWall}</button>
                <button type="button" className="paint__chip" aria-pressed={everyWall} onClick={() => { if (!everyWall) onAllWalls(finish, t.putAll(product.name)); }}>{t.allWalls}</button>
              </div>
            </>
          )}
          <div className="paint__label">{t.design}</div>
          <div className="paint__chips" role="group" aria-label={t.design}>
            {DESIGNS_FOR[sample.kind as 'tile' | 'wood' | 'wallpaper'].map((d) => (
              <button key={d} type="button" className="paint__chip finish__design" aria-pressed={finish.design === d} onClick={() => onChange({ ...finish, design: d }, t.laid(what))}>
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
          <Amount room={room} finish={finish} product={product} />
          <div className="paint__buttons">
            <Button variant="quiet" onClick={() => onChange(undefined, t.takenOff(what))}>{t.takeOff}</Button>
          </div>
        </>
      )}
    </section>
  );
}

/** FIN-03.4: how much to buy, for every surface in the room with this same sample. */
function Amount({ room, finish, product }: { room: FinishPanelProps['room']; finish: SurfaceFinish; product: Product }) {
  const sample = product.sample!;
  const surfaces: Surface[] = [
    ...Object.entries(room.finishes.walls).filter(([, f]) => f.productId === finish.productId).map(([k]) => ({ kind: 'wall' as const, index: Number(k) })).sort((a, b) => a.index - b.index),
    ...(room.finishes.floor?.productId === finish.productId ? [{ kind: 'floor' as const }] : []),
    ...(room.finishes.ceiling?.productId === finish.productId ? [{ kind: 'ceiling' as const }] : []),
  ];
  const designs = [...Object.values(room.finishes.walls), room.finishes.floor, room.finishes.ceiling].flatMap((f) => (f && f.productId === finish.productId ? [f.design] : []));
  const a = amountFor(room, surfaces, sample, designs, product.price?.minor ?? null);
  const letters = surfaces.flatMap((s) => (s.kind === 'wall' ? [wallLetter(s.index)] : []));
  const where = [letters.length ? t.wallList(letters) : null, surfaces.some((s) => s.kind === 'floor') ? t.theFloor : null, surfaces.some((s) => s.kind === 'ceiling') ? t.theCeiling : null].filter(Boolean).join(' and ');
  const wood = sample.kind === 'wood';
  const angled = designs.some((d) => d === 'herringbone' || d === 'diagonal');
  const head = sample.kind === 'wallpaper' ? t.rolls(a.pieces) : a.boxes !== null ? t.boxes(a.boxes, t.tiles(a.pieces, wood)) : t.tiles(a.pieces, wood);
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
