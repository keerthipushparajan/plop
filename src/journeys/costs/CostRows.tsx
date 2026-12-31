import type { CostLine, RoomCosts } from '../../core/costs/costs';
import { costWords, lineName, lineNote, quantityText, unitText } from '../../core/costs/words';
import { formatMoney, type Money } from '../../core/money';
import type { PaintPrice } from '../../core/costs/paintPrice';
import { PriceField, TinField } from './PriceField';
import { costStrings as t } from './strings';

interface CostRowsProps {
  title: string;
  /** The design option these are for, when the room has more than one. */
  option: string | null;
  costs: RoomCosts;
  currency: string;
  thumbs: Record<string, string | null>;
  onPrice: (productId: string, price: Money | null) => void;
  onPaint: (key: string, price: PaintPrice) => void;
}

/** A line's total, or why it has none; always in words (COST-01.2). */
export function LineTotal({ line, currency }: { line: CostLine; currency: string }) {
  if (line.totalMinor !== null) return <span className="money">{formatMoney({ minor: line.totalMinor, currency })}</span>;
  return <span className="cost-sheet__missing">{line.missing === 'rate' ? costWords.noRate : costWords.noPrice}</span>;
}

export function LinePicture({ line, thumbs }: { line: CostLine; thumbs: Record<string, string | null> }) {
  const photo = line.product?.photos.front ? thumbs[line.product.photos.front] : null;
  return <span className="cost-sheet__picture" style={line.paint ? { background: line.paint.hex } : undefined} aria-hidden="true">{photo && <img src={photo} alt="" />}</span>;
}

/** COST-01.1: one room in the cost sheet, with its own total. */
export function CostRows({ title, option, costs, currency, thumbs, onPrice, onPaint }: CostRowsProps) {
  const howMany = (l: CostLine) => {
    const { paint } = l;
    if (!paint) return `${quantityText(l.tenths)} ${unitText(l.unit, l.tenths)}`.trim();
    return <span className="cost-sheet__tins">{quantityText(l.tenths)} × <TinField label={t.tinOf(lineName(l))} litres={paint.tin.litres} onChange={(litres) => onPaint(paint.key, { ...paint.tin, litres })} /> {t.tinWords}</span>;
  };
  const priceBox = (l: CostLine) => {
    const { paint, product } = l;
    if (!paint && !product) return <span className="cost-sheet__note">{t.gone}</span>;
    return <PriceField label={t.priceOf(lineName(l))} value={l.price} currency={currency} placeholder={t.typePrice}
      onChange={(price) => (paint ? onPaint(paint.key, { ...paint.tin, price }) : onPrice(l.key, price))} />;
  };
  return (
    <tbody>
      <tr className="cost-sheet__room"><th scope="rowgroup" colSpan={3}>{title}{option && <small> {option}</small>}</th><td className="money">{formatMoney({ minor: costs.totalMinor, currency })}</td></tr>
      {costs.lines.map((l) => (
        <tr key={l.key}>
          <td><span className="cost-sheet__what"><LinePicture line={l} thumbs={thumbs} /><span><b>{lineName(l)}</b><small>{lineNote(l)}</small></span></span></td>
          <td>{howMany(l)}</td>
          <td>{priceBox(l)}</td>
          <td><LineTotal line={l} currency={currency} /></td>
        </tr>
      ))}
      {costs.lines.length === 0 && <tr><td colSpan={4} className="cost-sheet__note">{t.empty}</td></tr>}
    </tbody>
  );
}
