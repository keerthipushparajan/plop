import { wallLetter } from '../room/geometry';
import { paintNameShown } from '../room/readyColours';
import type { CostLine, CostPlaces, CostUnit } from './costs';

// Words shared by the cost sheet on the screen and the Excel file (APP-12: lowercase). They are
// here because the Excel file is written outside the window.
export const costWords = {
  units: {
    each: ['', ''], tile: ['tile', 'tiles'], plank: ['plank', 'planks'], box: ['box', 'boxes'], roll: ['roll', 'rolls'],
    metre: ['metre', 'metres'], pair: ['pair', 'pairs'], tin: ['tin', 'tins'],
  } as Record<CostUnit, [string, string]>,
  noPrice: 'no price yet',
  noRate: 'no exchange rate yet',
  notIncluded: "delivery, installation and labour are not included. include delivery in a product's price if it applies.",
  tins: (n: number, litres: string) => `${n === 1 ? 'tin' : 'tins'} of ${litres} litres`,
  needs: (litres: string) => `needs ${litres} litres`,
  part: (letter: string) => `part of wall ${letter}`,
  floor: 'the floor',
  ceiling: 'the ceiling',
  wallsNamed: (letters: string[]) => (letters.length === 1 ? `wall ${letters[0]}` : `walls ${letters.slice(0, -1).join(', ')} and ${letters.at(-1)}`),
  openings: { window: ['window', 'windows'], door: ['door', 'doors'], archway: ['archway', 'archways'] } as Record<CostPlaces['openings'][number], [string, string]>,
  // The Excel file.
  sheetSummary: 'summary',
  sheetAll: 'everything',
  title: (day: string) => `what it all costs, ${day}`,
  summaryHeads: ['room', 'design option', 'total', 'no price yet'],
  heads: ['picture', 'room', 'what', 'notes', 'how many', 'unit', 'price for one', 'total', 'link'],
  whole: 'whole project',
  budget: 'budget',
  left: 'left',
  over: 'over',
  file: (name: string) => `${name} costs`,
};

export const quantityText = (tenths: number): string => (tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1));
export const unitText = (unit: CostUnit, tenths: number): string => costWords.units[unit][tenths === 10 ? 0 : 1];

/** A paint's name with its finish, or its colour code when it has no name. */
export const lineName = (l: Pick<CostLine, 'name' | 'paint'>): string => (l.paint ? `${paintNameShown(l.paint) || l.paint.hex}, ${l.paint.finish}` : l.name);

/** "needs 5.4 litres, walls b, c and d", "part of wall a, the floor", "2 windows". */
export function lineNote(l: Pick<CostLine, 'paint' | 'places'>): string {
  const p = l.places;
  const kinds = (['window', 'door', 'archway'] as const).flatMap((k) => { const n = p?.openings.filter((o) => o === k).length ?? 0; return n ? [n === 1 ? `the ${costWords.openings[k][0]}` : `${n} ${costWords.openings[k][1]}`] : []; });
  return [
    ...(l.paint ? [costWords.needs(l.paint.litres.toFixed(1))] : []),
    ...(p?.walls.length ? [costWords.wallsNamed(p.walls.map(wallLetter))] : []),
    ...(p?.parts ?? []).map((w) => costWords.part(wallLetter(w))),
    ...(p?.floor ? [costWords.floor] : []), ...(p?.ceiling ? [costWords.ceiling] : []), ...kinds,
  ].join(', ');
}
