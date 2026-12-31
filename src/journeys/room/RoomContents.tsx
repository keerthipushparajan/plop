import { useState, type CSSProperties, type ReactNode } from 'react';
import { areaOn } from '../../core/room/finishArea';
import { wallLetter, walls } from '../../core/room/geometry';
import type { ItemKind, ItemRef } from '../../core/room/items';
import { onSurface } from '../../core/room/onSurface';
import type { RoomFile } from '../../core/room/schema';
import type { PlanSelection } from '../../plan2d/PlanView';
import { usesAnything } from '../../core/product/productList';
import { usedProducts } from '../../core/room/usedProducts';
import { Button } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { productListStrings } from '../productlist/strings';
import { finishStrings } from './finish/strings';
import { itemStrings } from './items/strings';
import { fitStrings, roomProductStrings as pt } from './products/strings';
import { roomStrings as t } from './strings';
import { surfaceSwatch, type SampleLooks } from './tools/look';

interface RoomContentsProps {
  room: RoomFile;
  selection: PlanSelection;
  onPick: (s: NonNullable<PlanSelection>) => void;
  nameOf: (ref: ItemRef) => string;
  productName: (placedId: string) => string;
  /** Placed products with something to check (FIT-06). */
  warned: ReadonlySet<string>;
  looks: SampleLooks;
  /** OPT-01: the design options, first in the list. */
  options?: ReactNode;
  /** PROD-06: opens the list of products with their links. */
  onList: () => void;
}

// VIEW-04.1: the calm list of what's in the room.
export function RoomContents({ room, selection, onPick, nameOf, productName, warned, looks, options, onList }: RoomContentsProps) {
  const [showWalls, setShowWalls] = useState(true);
  const ws = walls(room.shape);
  const row = (s: NonNullable<PlanSelection>, key: string, children: ReactNode, swatch?: CSSProperties) => {
    const selected = JSON.stringify(selection) === JSON.stringify(s) || (s.kind === 'wall' && selection?.kind === 'walls');
    return (
      <button key={key} type="button" className={`room-screen__item${selected ? ' is-selected' : ''}`} aria-pressed={selected} onClick={() => onPick(s)}>
        {swatch && <span className="surface-dot" style={swatch} aria-hidden="true" />}<span>{children}</span>
      </button>
    );
  };
  const tag = (text: string) => <span className="room-screen__hidden"> {text}</span>;
  const groups: { title: string; kind: ItemKind; ids: { id: string; hidden: boolean }[] }[] = [
    { title: itemStrings.doorsTitle, kind: 'opening', ids: room.openings },
    { title: itemStrings.fixedTitle, kind: 'fixed', ids: room.fixed },
    { title: itemStrings.socketsTitle, kind: 'socket', ids: room.sockets },
  ];
  return (
    <nav className="room-screen__contents" aria-label={t.contentsTitle}>
      <h2 className="room-screen__list-title">{t.contentsTitle}</h2>
      {options}
      <h3 className="label-caps">{t.theRoom}</h3>
      <button type="button" className="room-screen__group" aria-expanded={showWalls} onClick={() => setShowWalls(!showWalls)}>
        <span>{t.walls(ws.length)}</span><span aria-hidden="true">{showWalls ? '▾' : '▸'}</span>
      </button>
      {showWalls && ws.map((w) => row({ kind: 'wall', index: w.index }, `w${w.index}`, <>{t.wall(wallLetter(w.index))}{areaOn(room.finishes, w.index) && tag(finishStrings.partTag)}</>, surfaceSwatch(onSurface(room, { kind: 'wall', index: w.index }), 'wall', looks)))}
      {row({ kind: 'floor' }, 'floor', t.floor, surfaceSwatch(onSurface(room, { kind: 'floor' }), 'floor', looks))}
      {row({ kind: 'ceiling' }, 'ceiling', t.ceiling, surfaceSwatch(onSurface(room, { kind: 'ceiling' }), 'ceiling', looks))}
      {groups.filter((g) => g.ids.length > 0).map((g) => (
        <div key={g.kind} role="group" aria-label={g.title}>
          <h3 className="label-caps">{g.title}</h3>
          {g.ids.map((i) => {
            const ref = { kind: g.kind, id: i.id };
            return row({ kind: 'item', ref }, i.id, <>{nameOf(ref)}{g.kind === 'opening' && room.curtains[i.id] && tag(finishStrings.curtainTag)}{i.hidden && tag(t.hiddenTag)}</>);
          })}
        </div>
      ))}
      {usesAnything(usedProducts(room)) && (
        <div role="group" aria-label={pt.productsTitle}>
          <h3 className="label-caps">{pt.productsTitle}</h3>
          <Button compact className="room-screen__list" icon={<Icon name="list" />} onClick={onList}>{productListStrings.open}</Button>
          {room.products.map((p) => row({ kind: 'product', id: p.id }, p.id, <>
            {productName(p.id)}{p.hidden && tag(t.hiddenTag)}
            {warned.has(p.id) && <span className="room-screen__warn"><span className="visually-hidden">{fitStrings.dotLabel}</span></span>}
          </>))}
        </div>
      )}
    </nav>
  );
}
