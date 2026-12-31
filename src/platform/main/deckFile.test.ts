import JSZip from 'jszip';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { saveDeck } from './deckFile';

const PNG = { bytes: new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')), width: 1, height: 1 };
const JPEG = { bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0xff, 0xd9]), width: 900, height: 1600 };
const step = (title: string, was = false) => ({ title, line: 'by wall a.', picture: JPEG, plan: PNG, was: was ? JPEG : null });
const input = (room = 'Den', steps = [step('the empty Den.'), step('the Sofa moves.', true)]) => ({
  room, wordmark: PNG, cover: { title: `${room}.`, line: 'how it all came together.', picture: JPEG }, steps, end: { title: 'from this... to this!', line: 'the same spot.', before: JPEG, after: JPEG },
});
const folder = async () => join(await mkdtemp(join(tmpdir(), 'plop-deck-')), 'deliverables');
const open = async (dir: string, file: string) => JSZip.loadAsync(await readFile(join(dir, file)));
const xml = async (dir: string, file: string, n: number) => (await open(dir, file)).file(`ppt/slides/slide${n}.xml`)!.async('string');

describe('DECK-01.7 the deck as a PowerPoint file', () => {
  it('DECK-01.7 a slide each, with words that can be changed, a fade, and where it was on a move', async () => {
    const dir = await folder(), file = await saveDeck(dir, input());
    expect(file).toBe('Den, how it came together.pptx');
    const zip = await open(dir, file);
    expect(Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))).toHaveLength(4);
    expect(Object.values(zip.files).some((f) => f.dir)).toBe(false);
    const moved = await xml(dir, file, 3);
    expect(moved).toContain('<a:t>the Sofa moves.</a:t>');
    expect(moved).toContain('type="title"');
    expect(moved).toContain('<a:t>where it was</a:t>');
    expect(moved).toContain('<p:fade/>');
    expect(moved.match(/<p:pic>/g)).toHaveLength(3);
    expect(await zip.file('ppt/theme/theme1.xml')!.async('string')).toContain('<a:clrScheme name="plop.">');
  });
  it('DECK-01.7 never replaces a deck that is there', async () => {
    const dir = await folder();
    await saveDeck(dir, input()); await saveDeck(dir, input()); await saveDeck(dir, input());
    expect((await readdir(dir)).sort()).toEqual(['Den, how it came together (2).pptx', 'Den, how it came together (3).pptx', 'Den, how it came together.pptx']);
  });
  it('DECK-01.7 names with signs, and very long ones, still make a file', async () => {
    const dir = await folder(), file = await saveDeck(dir, input('Mum & Dad: <den>?', [step(`Sofa & "chair" <big>${String.fromCharCode(11)}`), step('x'.repeat(500))]));
    expect(file).not.toMatch(/[<>:"/\\|?*]/);
    expect(await xml(dir, file, 2)).toContain('Sofa &amp; &quot;chair&quot; &lt;big&gt;</a:t>');
    expect(await xml(dir, file, 3)).toContain(`>${'x'.repeat(200)}<`);
  });
  it('DECK-01.7 only pictures go in', async () => {
    const dir = await folder(), bad = { ...input(), wordmark: { ...PNG, bytes: new Uint8Array([1, 2, 3, 4]) } };
    await expect(saveDeck(dir, bad)).rejects.toThrow();
    await expect(readdir(dir)).rejects.toThrow();
  });
});
