import type { Product, SampleKind } from '../../../core/product/schema';
import { formatMoney } from '../../../core/money';
import { curtainLengthMm, fabricMetres, newCurtain, quickLength, ROD_EXTRA_MM, rodWidthMm } from '../../../core/room/curtain';
import type { Curtain, Opening } from '../../../core/room/schema';
import type { UnitSystem } from '../../../core/settings';
import { formatLength } from '../../../core/units';
import { Button } from '../../../ui/components/Button';
import { LengthField } from '../../../ui/components/LengthField';
import { finishStrings as t } from './strings';
import '../paint/paint.css';
import './finish.css';

// FIN-09: the Curtain section at the top of a window's, door's or archway's details, as in the
// step 3 mockup Keerthi approved (18 December 2026).

interface CurtainPanelProps {
  opening: Opening;
  ceilingMm: number;
  curtain: Curtain | undefined;
  /** "the window", for undo labels. */
  what: string;
  byId: ReadonlyMap<string, Product>;
  samples: readonly Product[];
  thumbs: Record<string, string | null>;
  unitSystem: UnitSystem;
  onChange: (curtain: Curtain | undefined, label: string) => void;
  onAddSample: (kind: SampleKind) => void;
}

export function CurtainPanel({ opening, ceilingMm, curtain, what, byId, samples, thumbs, unitSystem, onChange, onAddSample }: CurtainPanelProps) {
  const of = (kind: SampleKind) => samples.filter((p) => p.sample?.kind === kind);
  const len = (mm: number) => formatLength(mm, unitSystem);
  const kindName = opening.kind === 'window' ? 'window' : opening.kind === 'door' ? 'door' : 'archway';

  const Fabrics = ({ chosen, onPick }: { chosen: string | null; onPick: (id: string) => void }) => (
    <div className="finish__mats">
      {of('fabric').map((p) => {
        const thumb = p.photos.front ? thumbs[p.photos.front] : null;
        return (
          <button key={p.id} type="button" className="finish__mat" aria-pressed={chosen === p.id} onClick={() => onPick(p.id)}>
            <span className="finish__swatch" style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined} aria-hidden="true" />
            {p.name}<small>{p.price ? formatMoney(p.price) : t.size('fabric', len(p.sample!.widthMm), '', null)}</small>
          </button>
        );
      })}
      <button type="button" className="finish__mat finish__mat--add" onClick={() => onAddSample('fabric')}>{t.addOwn}<small>{t.addFabric}</small></button>
    </div>
  );

  if (!curtain) {
    return (
      <section className="finish" data-testid="curtain-panel">
        <h3 className="label-caps">{t.curtain}</h3>
        <p className="room-screen__note">{t.hangOne(kindName)}</p>
        <Fabrics chosen={null} onPick={(id) => onChange(newCurtain(id), t.hung(byId.get(id)?.name ?? '', what))} />
      </section>
    );
  }

  const change = (next: Partial<Curtain>) => onChange({ ...curtain, ...next }, t.curtainChanged(what));
  const lengths = opening.kind === 'window' ? t.lengths.window : t.lengths.door;
  const rodW = rodWidthMm(curtain, opening);
  const lengthMm = curtainLengthMm(curtain, opening, ceilingMm);
  const front = byId.get(curtain.fabricId);
  const back = curtain.backFabricId ? byId.get(curtain.backFabricId) : undefined;
  const rod = curtain.rodId ? byId.get(curtain.rodId) : undefined;
  const ends = curtain.endsId ? byId.get(curtain.endsId) : undefined;
  const frontM = front?.sample ? fabricMetres(rodW, lengthMm, front.sample, curtain.panels) : null;
  const backM = back?.sample ? fabricMetres(rodW, lengthMm, back.sample, 'one') : null;
  // A rough total, in the fabric's currency, when every part with a price shares it.
  const currency = front?.price?.currency;
  const parts = [
    front?.price && frontM !== null ? Math.ceil(front.price.minor * frontM) : 0,
    back?.price && backM !== null && back.price.currency === currency ? Math.ceil(back.price.minor * backM) : 0,
    rod?.price && rod.price.currency === currency ? rod.price.minor * (back ? 2 : 1) : 0,
    ends?.price && ends.price.currency === currency ? ends.price.minor : 0,
  ];
  const total = currency ? parts.reduce((a, b) => a + b, 0) : 0;

  const Chips = ({ label, kind, chosen, none, onPick }: { label: string; kind: SampleKind; chosen: string | null; none: string; onPick: (id: string | null) => void }) => (
    <>
      <div className="paint__label">{label}</div>
      <div className="paint__chips" role="group" aria-label={label}>
        <button type="button" className="paint__chip" aria-pressed={chosen === null} onClick={() => onPick(null)}>{none}</button>
        {of(kind).map((p) => {
          const thumb = p.photos.front ? thumbs[p.photos.front] : null;
          return (
            <button key={p.id} type="button" className="paint__chip finish__design" aria-pressed={chosen === p.id} onClick={() => onPick(p.id)}>
              {thumb && <span className="finish__dot" style={{ backgroundImage: `url("${thumb}")` }} aria-hidden="true" />}{p.name}
            </button>
          );
        })}
        <button type="button" className="paint__chip" onClick={() => onAddSample(kind)}>{t.addOwn}</button>
      </div>
    </>
  );

  return (
    <section className="finish" data-testid="curtain-panel">
      <h3 className="label-caps">{t.curtain}</h3>
      <div className="paint__label">{t.layers}</div>
      <div className="paint__chips" role="group" aria-label={t.layers}>
        <button type="button" className="paint__chip" aria-pressed={!curtain.backFabricId} onClick={() => change({ backFabricId: null })}>{t.single}</button>
        <button type="button" className="paint__chip" aria-pressed={!!curtain.backFabricId}
          onClick={() => { if (!curtain.backFabricId) change({ backFabricId: (of('fabric').find((p) => p.id !== curtain.fabricId) ?? front)?.id ?? curtain.fabricId }); }}>{t.double}</button>
      </div>
      {curtain.backFabricId && (
        <>
          <div className="paint__label">{t.backFabric}</div>
          <Fabrics chosen={curtain.backFabricId} onPick={(id) => change({ backFabricId: id })} />
        </>
      )}
      <div className="paint__label">{curtain.backFabricId ? t.frontFabric : t.fabric}</div>
      <Fabrics chosen={curtain.fabricId} onPick={(id) => change({ fabricId: id })} />

      <div className="paint__label">{t.panels}</div>
      <div className="paint__chips" role="group" aria-label={t.panels}>
        <button type="button" className="paint__chip" aria-pressed={curtain.panels === 'pair'} onClick={() => change({ panels: 'pair' })}>{t.pair}</button>
        <button type="button" className="paint__chip" aria-pressed={curtain.panels === 'one'} onClick={() => change({ panels: 'one' })}>{t.one}</button>
      </div>

      <div className="paint__label">{t.length}</div>
      <div className="paint__chips" role="group" aria-label={t.length}>
        {(['sill', 'below', 'floor'] as const).map((k) => (
          <button key={k} type="button" className="paint__chip" aria-pressed={curtain.length === k} title={len(quickLength(k, curtain, opening, ceilingMm))} onClick={() => change({ length: k, lengthMm: null })}>{lengths[k]}</button>
        ))}
      </div>
      <div className="add-sample__row">
        <LengthField label={t.exactLength} mm={lengthMm} unitSystem={unitSystem} min={100} max={20000} onChange={(mm) => change({ length: 'typed', lengthMm: mm })} />
        <LengthField label={t.rodWidth} mm={rodW} unitSystem={unitSystem} min={100} max={20000} onChange={(mm) => change({ rodWidthMm: mm })} />
      </div>

      <div className="paint__label">{t.hang}</div>
      <div className="paint__chips" role="group" aria-label={t.hang}>
        <button type="button" className="paint__chip" aria-pressed={curtain.tie === 'flowing'} onClick={() => change({ tie: 'flowing' })}>{t.flowing}</button>
        <button type="button" className="paint__chip" aria-pressed={curtain.tie === 'tied'} onClick={() => change({ tie: 'tied' })}>{t.tied}</button>
      </div>

      <Chips label={t.rod} kind="rod" chosen={curtain.rodId} none={t.plainRod} onPick={(id) => change({ rodId: id })} />
      <Chips label={t.rodEnds} kind="rodEnds" chosen={curtain.endsId} none={t.noEnds} onPick={(id) => change({ endsId: id })} />

      <p className="paint__qty" data-testid="curtain-amount">
        {t.rodNote(len(rodW), len(ROD_EXTRA_MM), len(curtain.rodAboveMm), kindName)}
        {front && frontM !== null && <>{t.fabricLead}<b>{frontM.toFixed(1)} m</b>{t.fabricRest(front.name.toLowerCase(), curtain.panels === 'pair')}</>}
        {back && backM !== null && t.backNote(backM.toFixed(1), back.name.toLowerCase())}
        {currency && total > 0 && t.costNote(formatMoney({ minor: total, currency }))}
      </p>
      <div className="paint__buttons">
        <Button variant="quiet" onClick={() => onChange(undefined, t.tookDown(what))}>{t.takeDown}</Button>
      </div>
    </section>
  );
}
