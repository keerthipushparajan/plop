import type { MutableRefObject } from 'react';
import { compareLines, type RoomCosts } from '../../../core/costs/costs';
import { lineName, quantityText, unitText } from '../../../core/costs/words';
import { formatMoney } from '../../../core/money';
import { optionOf } from '../../../core/room/options';
import type { RoomFile } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { Icon } from '../../../ui/components/Icon';
import type { TakePicture } from '../../../view3d/roomPicture';
import { LinePicture, LineTotal } from '../../costs/CostRows';
import type { useLibrary } from '../products/useLibrary';
import { optionStrings as t } from './strings';
import { useOptionPictures } from './useOptionPictures';
import './options.css';

interface CompareOptionsProps {
  room: RoomFile;
  costs: ReadonlyMap<string, RoomCosts>;
  currency: string;
  library: ReturnType<typeof useLibrary>;
  take: MutableRefObject<TakePicture | null>;
  onUse: (id: string) => void;
  /** Keep this one steady: the box takes the focus again when it changes. */
  onClose: () => void;
}

/** COST-04: the room's options side by side, by picture and by cost. */
export function CompareOptions({ room, costs, currency, library, take, onUse, onClose }: CompareOptionsProps) {
  const { list, openId, favouriteId } = room.options;
  const pictures = useOptionPictures(room, library, take);
  const money = (minor: number) => formatMoney({ minor, currency });
  const open = optionOf(room, openId)!;
  const all = list.map((o) => costs.get(o.id)!);
  const { different, same } = compareLines(all);
  const against = (minor: number) => {
    const gap = minor - costs.get(openId)!.totalMinor;
    return gap === 0 ? t.sameCost : gap > 0 ? t.more(money(gap), open.name) : t.less(money(-gap), open.name);
  };
  return (
    <Dialog title={t.compareTitle} onClose={onClose} className="compare-options">
      <div className="compare-options__scroll" tabIndex={0} role="group" aria-label={t.title}>
        <div className="compare-options__cards" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(260px, 1fr))` }}>
          {list.map((o, i) => {
            const { totalMinor, noPrice, noRate } = all[i]!;
            const isOpen = o.id === openId, picture = pictures[o.id];
            return (
              <article key={o.id} aria-label={o.name} data-open={isOpen || undefined}>
                {picture ? <img src={picture} alt={t.picture(o.name)} /> : <span className="compare-options__wait">{picture === null ? t.noPicture : t.drawing}</span>}
                <h3>{o.name}</h3>
                {o.id === favouriteId && <span className="compare-options__favourite"><Icon name="star" />{t.favourite}</span>}
                <span className="money">{money(totalMinor)}</span>
                <small>{isOpen ? t.openNow : against(totalMinor)}</small>
                {noPrice > 0 && <small className="cost-sheet__missing">{t.noPrice(noPrice)}</small>}
                {noRate > 0 && <small className="cost-sheet__missing">{t.noRate(noRate)}</small>}
                <Button disabled={isOpen} aria-label={isOpen ? undefined : t.useNamed(o.name)} onClick={() => onUse(o.id)}>{isOpen ? t.thisIsOpen : t.use}</Button>
              </article>
            );
          })}
        </div>
        <table>
          <thead><tr><th scope="col">{t.different}</th>{list.map((o) => <th scope="col" key={o.id}>{o.name}</th>)}</tr></thead>
          <tbody>
            {different.map(({ key, line, each }) => (
              <tr key={key}>
                <td><span className="cost-sheet__what"><LinePicture line={line} thumbs={library.thumbs} /><b>{lineName(line)}</b></span></td>
                {each.map((l, i) => (
                  <td key={list[i]!.id}>{l ? <LineTotal line={l} currency={currency} /> : <small>{t.notInIt}</small>}
                    {l && l.tenths !== 10 && <small>{l.unit === 'each' ? t.ofThem(quantityText(l.tenths)) : `${quantityText(l.tenths)} ${unitText(l.unit, l.tenths)}`}</small>}</td>
                ))}
              </tr>
            ))}
            {different.length === 0 && <tr><td colSpan={list.length + 1}>{t.nothing}</td></tr>}
            {same.count > 0 && <tr><td><b>{t.same}</b> <small>{t.things(same.count)}</small></td>{same.eachMinor.map((minor, i) => <td key={list[i]!.id} className="money">{money(minor)}</td>)}</tr>}
          </tbody>
        </table>
      </div>
      <div className="compare-options__foot"><p>{t.sameView}</p><Button data-autofocus onClick={onClose}>{t.close}</Button></div>
    </Dialog>
  );
}
