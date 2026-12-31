import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type { Alignment, Font, Row } from 'exceljs';
import type { CostLine, RoomCosts } from '../../core/costs/costs';
import { costWords as t, lineName, lineNote, unitText } from '../../core/costs/words';
import { findCurrency } from '../../core/currencies';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { writeFileAtomic } from './atomicWrite';

// COST-03: the cost sheet as an Excel file. Every total is an Excel sum with plop.'s own number
// saved beside it, so the file shows the same totals and follows when a price is changed in Excel.

export interface CostWorkbook {
  title: string;
  /** "30 december 2026". */
  day: string;
  currency: string;
  rooms: { name: string; option: string; costs: RoomCosts }[];
  /** The whole project's sum and budget; null for one room on its own. */
  whole: { budgetMinor: number | null } | null;
  /** COST-03.2: a small PNG of the product, if it has a photo. */
  pictureOf: (line: CostLine) => { png: Uint8Array; width: number; height: number } | null;
  linkOf: (line: CostLine) => string | null;
}

const INK = 'FF3A230A', RED = 'FFC8361C', PAPER = 'FFFAF5EE', LINE = 'FFD9CBB8', BLUE = 'FF2F6FDB';
const FONT: Partial<Font> = { name: 'Calibri', size: 11, color: { argb: INK } };
const PICTURE_PX = 36, ROW_PT = 32;

/** How Excel shows money: the currency's own sign and decimals, and lakhs and crores for rupees. */
export function moneyFormat(currency: string): string {
  const c = findCurrency(currency);
  const digits = c?.minorUnits ?? 2;
  const dec = digits ? `.${'0'.repeat(digits)}` : '';
  const sign = `"${(c?.symbol ?? currency).replace(/"/g, '')}"`;
  if (currency === 'INR') return `[>=10000000]${sign}##\\,##\\,##\\,##0${dec};[>=100000]${sign}##\\,##\\,##0${dec};${sign}#,##0${dec}`;
  return `${sign}#,##0${dec}`;
}

export async function costWorkbook(sheet: CostWorkbook): Promise<Uint8Array> {
  // Read only when it is needed: it is large, and plop. should open quickly. This ready-made
  // bundle can't unpack files, so none of the packages for that are shipped (decision 60).
  const { default: Excel } = await import('exceljs/dist/exceljs.bare.min.js');
  const book = new Excel.Workbook();
  const money = moneyFormat(sheet.currency);
  const digits = findCurrency(sheet.currency)?.minorUnits ?? 2;
  const amount = (minor: number) => minor / 10 ** digits;
  const look = (row: Row, font: Partial<Font> = {}) => row.eachCell({ includeEmpty: true }, (c) => { c.font = { ...FONT, ...font }; });
  const head = (row: Row, right: number[], indented: number[] = []) => {
    row.height = 24;
    row.eachCell((c, i) => {
      c.font = { ...FONT, bold: true, color: { argb: PAPER } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: RED } };
      c.alignment = { vertical: 'middle', ...(right.includes(i) ? { horizontal: 'right' } : {}), ...(indented.includes(i) ? { indent: 1 } : {}) } as Partial<Alignment>;
    });
  };

  const summary = book.addWorksheet(t.sheetSummary, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const all = book.addWorksheet(t.sheetAll, {
    views: [{ state: 'frozen', ySplit: 1, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  all.columns = [8, 18, 32, 36, 10, 18, 18, 18, 44].map((width) => ({ width }));
  head(all.addRow(t.heads), [5, 7, 8], [6, 9]);
  const ranges: { from: number; to: number }[] = [];
  for (const room of sheet.rooms) {
    const from = all.rowCount + 1;
    for (const l of room.costs.lines) {
      const why = l.missing === 'rate' ? t.noRate : t.noPrice;
      const row = all.addRow(['', room.name, lineName(l), lineNote(l), l.tenths / 10, l.paint ? t.tins(l.tenths / 10, String(l.paint.tin.litres)) : unitText(l.unit, l.tenths), l.price ? amount(l.price.minor) : why]);
      const n = row.number;
      row.getCell(8).value = { formula: `IF(ISNUMBER(G${n}),ROUND(E${n}*G${n},${digits}),"${t.noPrice}")`, result: l.totalMinor === null ? t.noPrice : amount(l.totalMinor) };
      row.getCell(9).value = '';
      row.height = ROW_PT;
      look(row);
      row.eachCell({ includeEmpty: true }, (c, i) => {
        c.border = { bottom: { style: 'thin', color: { argb: LINE } } };
        c.alignment = { vertical: 'middle', wrapText: true, ...(i === 5 || i === 7 || i === 8 ? { horizontal: 'right' } : {}), ...(i === 6 || i === 9 ? { indent: 1 } : {}) } as Partial<Alignment>;
        if (i === 7 || i === 8) c.numFmt = money;
      });
      const link = sheet.linkOf(l);
      if (link) { row.getCell(9).value = { text: link, hyperlink: link }; row.getCell(9).font = { ...FONT, underline: true, color: { argb: BLUE } }; }
      const pic = sheet.pictureOf(l);
      if (pic) {
        const scale = PICTURE_PX / Math.max(pic.width, pic.height);
        // exceljs asks for its own old kind of Buffer; the bytes are the same.
        const id = book.addImage({ buffer: Buffer.from(pic.png) as never, extension: 'png' });
        all.addImage(id, { tl: { col: 0.15, row: n - 1 + 0.08 }, ext: { width: pic.width * scale, height: pic.height * scale } });
      }
    }
    ranges.push({ from, to: all.rowCount });
  }
  const total = sheet.rooms.reduce((sum, r) => sum + r.costs.totalMinor, 0);
  const last = all.rowCount;
  const end = all.addRow(['', '', t.sheetAll, '', '', '', '', last > 1 ? { formula: `SUM(H2:H${last})`, result: amount(total) } : 0]);
  end.height = 28;
  look(end, { bold: true, size: 13 });
  end.eachCell({ includeEmpty: true }, (c, i) => { c.alignment = { vertical: 'middle', ...(i === 8 ? { horizontal: 'right' } : {}) }; });
  end.getCell(8).numFmt = money;

  summary.columns = [28, 26, 22, 18].map((width) => ({ width }));
  look(summary.addRow([sheet.title]), { size: 20, bold: true });
  look(summary.addRow([t.title(sheet.day)]));
  summary.addRow([]);
  head(summary.addRow(t.summaryHeads), [3, 4]);
  const first = summary.rowCount + 1;
  sheet.rooms.forEach((room, i) => {
    const { from, to } = ranges[i]!;
    const missing = room.costs.noPrice + room.costs.noRate;
    const row = summary.addRow([room.name, room.option, to >= from ? { formula: `SUM(${t.sheetAll}!H${from}:H${to})`, result: amount(room.costs.totalMinor) } : 0, missing || '']);
    look(row);
    row.getCell(3).numFmt = money;
  });
  const closing = (label: string, value: number | { formula: string; result: number }, bold: boolean) => {
    const row = summary.addRow([label, '', value]);
    look(row, { bold });
    row.getCell(3).numFmt = money;
    return row.number;
  };
  if (sheet.whole) {
    const { budgetMinor } = sheet.whole;
    const whole = closing(t.whole, sheet.rooms.length ? { formula: `SUM(C${first}:C${summary.rowCount})`, result: amount(total) } : 0, true);
    if (budgetMinor !== null) {
      const budget = closing(t.budget, amount(budgetMinor), false);
      const row = closing('', { formula: `ABS(C${budget}-C${whole})`, result: amount(Math.abs(budgetMinor - total)) }, true);
      summary.getCell(`A${row}`).value = { formula: `IF(C${whole}>C${budget},"${t.over}","${t.left}")`, result: total > budgetMinor ? t.over : t.left };
    }
  }
  summary.addRow([]);
  look(summary.addRow([t.notIncluded]), { italic: true });
  return new Uint8Array(await book.xlsx.writeBuffer() as ArrayBuffer);
}

/** COST-03.1 / 03.3: saves it in the folder under a name not used yet; returns the file's name. */
export async function saveWorkbook(folder: string, name: string, bytes: Uint8Array): Promise<string> {
  await fs.mkdir(folder, { recursive: true });
  const taken = (await fs.readdir(folder)).map((f) => f.replace(/\.xlsx$/i, ''));
  const file = `${uniqueFolderName(cleanFolderName(t.file(name)), taken)}.xlsx`;
  await writeFileAtomic(join(folder, file), bytes);
  return file;
}
