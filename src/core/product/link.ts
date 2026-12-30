// PROD-04 has no link box: "where it's from" is free text, and often holds a web address.

/** The first web address in some typed text, ready to click, or null. Nothing is ever opened or fetched. */
export function linkIn(typed: string): string | null {
  const found = /\b(?:https?:\/\/|www\.)[^\s<>"']+/i.exec(typed)?.[0];
  if (!found) return null;
  // "see www.shop.com/lamp)." is not part of the address; "/lamp_(small)" is.
  let text = found.replace(/[.,;:!?…]+$/, '');
  while (text.endsWith(')') && text.split('(').length < text.split(')').length) text = text.slice(0, -1).replace(/[.,;:!?…]+$/, '');
  try {
    const url = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    return url.hostname.includes('.') ? url.href : null;
  } catch { return null; }
}
