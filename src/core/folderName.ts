// Folder names made from what people type must work on Windows and Mac (CLAUDE.md 6.3).

// eslint-disable-next-line no-control-regex -- control characters are exactly what we remove
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const MAX_LENGTH = 80;

/** PROJ-01.1: turns a typed name into a folder name that is valid everywhere. */
export function cleanFolderName(typed: string, fallback = 'Untitled project'): string {
  let name = typed.normalize('NFC').replace(/[\t\n\r]/g, ' ').replace(FORBIDDEN, '').replace(/\s+/g, ' ').trim();
  name = name.slice(0, MAX_LENGTH).replace(/[. ]+$/, '').trim();
  if (name === '' || /^\.+$/.test(name)) name = fallback;
  if (RESERVED.test(name)) name = `${name} project`;
  return name;
}

/**
 * PROJ-01.2: adds " (2)", " (3)"... until the name is free. Names that differ only by
 * upper/lower case count as the same, because Windows and Mac treat them that way.
 */
export function uniqueFolderName(wanted: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((n) => n.toLocaleLowerCase()));
  if (!used.has(wanted.toLocaleLowerCase())) return wanted;
  const base = wanted.replace(/ \((\d+)\)$/, '');
  for (let n = 2; ; n += 1) {
    const candidate = `${base} (${n})`;
    if (!used.has(candidate.toLocaleLowerCase())) return candidate;
  }
}
