import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type PptxGenJS from 'pptxgenjs';
import { deckFileSchema, type DeckFile, type Picture } from '../../core/deck/file';
import { deckLayout, fit, lettersFor, type Box, type WordsBox } from '../../core/deck/layout';
import { deckWords as t } from '../../core/deck/words';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { writeFileAtomic } from './atomicWrite';

// DECK-01.7: the deck as a PowerPoint file. Titles and lines are real titles and text boxes, so
// everything on a slide can be changed.

/** The deck's own colours (plop.'s, as in the tokens) and fonts every computer with Office has. */
const COLOURS = { dk1: '3A230A', lt1: 'FAF5EE', dk2: '6B5442', lt2: 'F0E6DA', accent1: 'C8361C', accent2: '2F6FDB', accent3: '4F6815', accent4: '8DA28C', accent5: '8B729C', accent6: 'FFEDAB', hlink: '2F6FDB', folHlink: '8B729C' };
const HEADING = 'Bookman Old Style', BODY = 'Calibri';

/** Characters a file for Office can't hold. */
// eslint-disable-next-line no-control-regex
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
const data = (p: Picture, type: 'jpeg' | 'png') => `image/${type};base64,${Buffer.from(p.bytes).toString('base64')}`;

export async function deckSlides(input: DeckFile): Promise<Uint8Array> {
  // Read only when it is needed, so plop. opens quickly.
  const { default: Pptx } = await import('pptxgenjs');
  const deck: PptxGenJS = new Pptx();
  deck.layout = 'LAYOUT_WIDE';
  deck.theme = { headFontFace: HEADING, bodyFontFace: BODY };
  deck.title = clean(t.file(input.room)); deck.author = 'plop.'; deck.company = 'plop.'; deck.subject = '';
  const { text1: ink, text2: muted, background1: paper, background2: oat } = deck.SchemeColor;

  const at = deckLayout(input.cover.picture, input.steps[0]?.plan ?? { width: 2, height: 1 });
  const box = ({ x, y, w, h }: Box): Box => ({ x, y, w, h });
  const words = (name: 'title' | 'line', b: WordsBox): { placeholder: { options: PptxGenJS.PlaceholderProps; text: string } } => {
    const isTitle = name === 'title';
    return { placeholder: { options: { name, type: isTitle ? 'title' : 'body', margin: 0, align: 'left', bold: isTitle, color: isTitle ? ink : muted, ...box(b), fontSize: b.most, valign: b.low ? 'bottom' : 'top' }, text: '' } };
  };
  const master = (title: string, colour: PptxGenJS.ThemeColor, b: { title: WordsBox; line: WordsBox }, more = {}) => deck.defineSlideMaster({ title, background: { color: colour }, objects: [words('title', b.title), words('line', b.line)], ...more });
  master('cover', oat, at.cover);
  master('step', paper, at.step, { slideNumber: { ...at.number, fontSize: 11, color: muted, align: 'right', margin: 0 } });
  master('before and after', oat, at.end);

  const say = (s: PptxGenJS.Slide, w: { title: string; line: string }, b: { title: WordsBox }) => {
    s.addText(clean(w.title) || ' ', { placeholder: 'title', fontSize: lettersFor(w.title, b.title) });
    s.addText(clean(w.line) || ' ', { placeholder: 'line' });
  };
  const put = (s: PptxGenJS.Slide, p: Picture, b: Box, name: string, alt: string, type: 'jpeg' | 'png' = 'jpeg') => s.addImage({ data: data(p, type), ...box(b), altText: clean(alt), objectName: name });

  const cover = deck.addSlide({ masterName: 'cover' });
  say(cover, input.cover, at.cover);
  put(cover, input.wordmark, fit(input.wordmark, at.wordmark), 'plop.', 'plop.', 'png');
  put(cover, input.cover.picture, at.picture, 'the finished room', input.cover.title);

  for (const step of input.steps) {
    const s = deck.addSlide({ masterName: 'step' });
    say(s, step, at.step);
    put(s, step.picture, at.picture, 'picture', step.title);
    put(s, step.plan, step.was ? at.planBesideWas : at.plan, 'floor plan', 'floor plan', 'png');
    if (!step.was) continue;
    s.addText(t.whereItWas, { ...box(at.wasWords), fontSize: 14, bold: true, color: ink, margin: 0, isTextBox: true, objectName: `${t.whereItWas}, words` });
    put(s, step.was, at.was, t.whereItWas, t.whereItWas);
  }

  const end = deck.addSlide({ masterName: 'before and after' });
  say(end, input.end, at.end);
  put(end, input.end.before, at.ends[0], t.before, t.before);
  put(end, input.end.after, at.ends[1], t.after, t.after);

  return finished(await deck.write({ outputType: 'uint8array' }) as Uint8Array);
}

/** What the package can't write itself: plop.'s colours as the deck's theme, and a soft fade between slides. */
async function finished(bytes: Uint8Array): Promise<Uint8Array> {
  const { default: Zip } = await import('jszip');
  const zip = await Zip.loadAsync(bytes), theme = 'ppt/theme/theme1.xml';
  const change = async (path: string, by: (xml: string) => string) => {
    const was = await zip.file(path)!.async('string'), is = by(was);
    if (is === was) throw new Error(`Nothing to change in ${path}`);
    zip.file(path, is);
  };
  const scheme = `<a:clrScheme name="plop.">${Object.entries(COLOURS).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme>`;
  await change(theme, (xml) => xml.replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, scheme).replace(/(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g, '$1plop."'));
  for (const path of Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))) await change(path, (xml) => xml.replace('</p:clrMapOvr>', '</p:clrMapOvr><p:transition spd="slow"><p:fade/></p:transition>'));
  // Some cloud folders refuse a file that lists its own folders. (`remove` would take what is in them too.)
  for (const path of Object.keys(zip.files)) if (zip.files[path]!.dir) delete zip.files[path];
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Saves the deck in this folder under a name nothing else has yet; gives the file's name. */
export async function saveDeck(folder: string, input: unknown): Promise<string> {
  const deck = deckFileSchema.parse(input), bytes = await deckSlides(deck);
  await fs.mkdir(folder, { recursive: true });
  const taken = (await fs.readdir(folder)).filter((f) => /\.pptx$/i.test(f)).map((f) => f.replace(/\.pptx$/i, ''));
  const file = `${uniqueFolderName(cleanFolderName(t.file(deck.room)), taken)}.pptx`;
  await writeFileAtomic(join(folder, file), bytes);
  return file;
}
