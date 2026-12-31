import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Excel from 'exceljs';
import { describe, expect, it } from 'vitest';
import { costProducts, costRoom } from '../../../tests/fixtures/costRoom';
import { roomCosts } from '../../core/costs/costs';
import type { ProjectSummary } from '../../core/project';
import { addOption } from '../../core/room/options';
import { saveCostFile, type CostFileSources } from './costFile';
import { moneyFormat } from './costWorkbook';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
// The living room has two options: the favourite (with the sofa) and the open one, without it.
const both = addOption(costRoom(), 'b', 'Grey sofa');
const files = { living: { ...both, products: both.products.slice(1) }, hall: { ...costRoom(), name: 'Hall', products: [] } };
const rates = { GBP: { one: 'GBP', equals: '120' } };

async function sources(): Promise<CostFileSources> {
  const folder = await mkdtemp(join(tmpdir(), 'plop-cost-'));
  return {
    project: { folder, name: 'Our flat', currency: 'INR', rates, budget: { minor: 30000000, currency: 'INR' }, paintPrices: {} } as unknown as ProjectSummary,
    rooms: { list: async () => [{ folder: 'living' }, { folder: 'hall' }] as never, load: async (_p, r) => files[r as keyof typeof files] },
    library: { list: async () => costProducts.map((p) => (p.id === 'sofa' ? { ...p, photos: { front: 'photos/sofa.jpg' } } : p)) },
    picture: () => ({ png: PNG, width: 1, height: 1 }),
    now: new Date(2026, 11, 30),
  };
}
async function open(from: CostFileSources, name: string) {
  const book = new Excel.Workbook();
  await book.xlsx.load(await readFile(join(from.project.folder, 'deliverables', name)) as never);
  return { book, summary: book.getWorksheet('summary')!, all: book.getWorksheet('everything')! };
}
const context = { products: new Map(costProducts.map((p) => [p.id, p])), currency: 'INR', rates, paintPrices: {} };

describe('COST-03 the cost sheet as an Excel file', () => {
  it('COST-03.1 the whole project: the favourite of each room, and the same totals as the screen', async () => {
    const from = await sources();
    expect(await saveCostFile(from, null)).toBe('Our flat costs.xlsx');
    const { summary, all } = await open(from, 'Our flat costs.xlsx');
    const living = roomCosts(costRoom(), context), hall = roomCosts(files.hall, context);
    expect(summary.getCell('B5').value).toBe('option a');
    expect(summary.getCell('C5').result).toBe(living.totalMinor / 100);
    expect(summary.getCell('C6').result).toBe(hall.totalMinor / 100);
    expect(summary.getCell('C7').result).toBeCloseTo((living.totalMinor + hall.totalMinor) / 100, 6);
    expect(summary.getCell('A9').result).toBe('left');
    // Every line's own sum gives plop.'s total, and the rows add up to it.
    let added = 0;
    for (let n = 2; n < all.rowCount; n++) {
      const [many, one, sum] = [5, 7, 8].map((c) => all.getRow(n).getCell(c));
      if (typeof one!.value === 'number') { expect(sum!.result).toBeCloseTo(Math.round(Number(many!.value) * one!.value * 100) / 100, 6); added += sum!.result as number; }
      else expect(sum!.result).toBe('no price yet');
    }
    expect(all.getRow(all.rowCount).getCell(8).result).toBeCloseTo(added, 6);
    expect(added).toBeCloseTo((living.totalMinor + hall.totalMinor) / 100, 6);
  });
  it('COST-03.1 one room: the option that is open, with no project total or budget', async () => {
    const from = await sources();
    expect(await saveCostFile(from, 'living')).toBe('Living room costs.xlsx');
    const { summary } = await open(from, 'Living room costs.xlsx');
    expect(summary.getCell('B5').value).toBe('Grey sofa');
    expect(summary.getCell('C5').result).toBe((roomCosts(costRoom(), context).totalMinor - 6000000) / 100);
    expect(summary.getCell('A6').value).toBeNull();
  });
  it('COST-03.2 has a picture and a link you can click when the product has them', async () => {
    const from = await sources();
    await saveCostFile(from, null);
    const { all } = await open(from, 'Our flat costs.xlsx');
    expect(all.getImages()).toHaveLength(1);
    expect(all.getRow(2).getCell(9).hyperlink).toBe('https://example.com/sofa');
    expect(all.getRow(3).getCell(9).value).toBe('');
  });
  it('COST-03.3 saving again never replaces the first file', async () => {
    const from = await sources();
    await saveCostFile(from, null);
    expect(await saveCostFile(from, null)).toBe('Our flat costs (2).xlsx');
    expect((await readdir(join(from.project.folder, 'deliverables'))).sort()).toEqual(['Our flat costs (2).xlsx', 'Our flat costs.xlsx']);
  });
  it('COST-03.2 shows money the way the currency is written', () => {
    expect(moneyFormat('JPY')).toBe('"¥"#,##0');
    expect(moneyFormat('GBP')).toBe('"£"#,##0.00');
    expect(moneyFormat('INR')).toContain('##\\,##\\,##0.00');
  });
});
