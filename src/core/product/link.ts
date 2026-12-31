// PROD-06: a product's shop link lives inside its "where it's from" words (PROD-01), so nothing
// new is saved. These find it, read one that was pasted, and put one in. plop. never opens it.

/** The most "where it's from" can hold (see productSchema). */
export const MAX_FROM_LENGTH = 500;

// Among other words, only something that is clearly an address counts: "Made.com" may be a shop's name.
const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"]+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s<>"]*/i;

function asLink(text: string): string | null {
  const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const { hostname, username } = new URL(link);
    return !username && /^[^.]+(\.[^.]+)+$/.test(hostname) ? link : null;
  } catch { return null; }
}

/** The address as it is written in the words, or null. Marks that end a sentence are not part of it. */
function written(words: string): string | null {
  const found = words.match(ADDRESS)?.[0];
  if (!found) return null;
  if (found === words.trim()) return found;
  let link = found.replace(/[,.;:!\]]+$/, '');
  // "(www.shop.com/lamp)" ends before the bracket; "/lamp_(small)" keeps it.
  while (link.endsWith(')') && link.split('(').length < link.split(')').length) link = link.slice(0, -1).replace(/[,.;:!\]]+$/, '');
  return link;
}

/** The link in "where it's from", ready to click ("https://" added when it was left off), or null. */
export function findLink(from: string): string | null {
  const found = written(from);
  return found ? asLink(found) : null;
}

/** What was typed or pasted as a link: '' for nothing, null when it isn't a web address. */
export function readLink(typed: string): string | null {
  const text = typed.trim();
  if (!text) return '';
  return findLink(text) ?? (/\s/.test(text) ? null : asLink(text));
}

/** "Where it's from" with this link in it. Other words, like the shop's name, stay. */
export function withLink(from: string, link: string): string {
  const old = written(from);
  if (old) return from.replace(old, () => link).trim();
  return [from.trim(), link].filter(Boolean).join(' ');
}
