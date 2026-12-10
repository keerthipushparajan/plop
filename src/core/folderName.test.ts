import { describe, expect, it } from 'vitest';
import { cleanFolderName, uniqueFolderName } from './folderName';

describe('PROJ-01.1 safe folder names on Windows and Mac', () => {
  it('PROJ-01.1 keeps ordinary names as typed', () => {
    expect(cleanFolderName('Our flat')).toBe('Our flat');
    expect(cleanFolderName("Amma's house")).toBe("Amma's house");
    expect(cleanFolderName('Café • Chennai 2027')).toBe('Café • Chennai 2027');
  });
  it('PROJ-01.1 removes characters Windows or Mac forbid', () => {
    expect(cleanFolderName('Flat <A>: "new"/old\\x|y?*')).toBe('Flat A newoldxy');
    expect(cleanFolderName('tab\there')).toBe('tab here');
  });
  it('PROJ-01.1 trims trailing dots and spaces, and squeezes spaces', () => {
    expect(cleanFolderName('  Our   flat...  ')).toBe('Our flat');
  });
  it('PROJ-01.1 avoids Windows reserved names', () => {
    expect(cleanFolderName('CON')).toBe('CON project');
    expect(cleanFolderName('lpt1')).toBe('lpt1 project');
    expect(cleanFolderName('nul.txt')).toBe('nul.txt project');
    expect(cleanFolderName('Console')).toBe('Console');
  });
  it('PROJ-01.1 empty or unusable names get a friendly default', () => {
    for (const bad of ['', '   ', '...', '???', '<>']) expect(cleanFolderName(bad)).toBe('Untitled project');
  });
  it('PROJ-01.1 very long names are shortened', () => {
    expect(cleanFolderName('a'.repeat(300)).length).toBe(80);
  });
});

describe('PROJ-01.2 two projects never share a folder', () => {
  it('PROJ-01.2 a free name is used as is', () => {
    expect(uniqueFolderName('Our flat', ['Studio'])).toBe('Our flat');
  });
  it('PROJ-01.2 adds (2), then (3)', () => {
    expect(uniqueFolderName('Our flat', ['Our flat'])).toBe('Our flat (2)');
    expect(uniqueFolderName('Our flat', ['Our flat', 'Our flat (2)'])).toBe('Our flat (3)');
  });
  it('PROJ-01.2 names differing only by case count as the same', () => {
    expect(uniqueFolderName('our FLAT', ['Our flat'])).toBe('our FLAT (2)');
  });
  it('PROJ-01.2 copying "Our flat (2)" gives "Our flat (3)", not "Our flat (2) (2)"', () => {
    expect(uniqueFolderName('Our flat (2)', ['Our flat', 'Our flat (2)'])).toBe('Our flat (3)');
  });
});
