import type { ProductCategory, ProductShape } from './schema';

// VIEW-05.13: everyday words in a product's name (then its notes) suggest its cartoon shape and
// category, so "Leopard side table" is drawn as a table even if Box and Seating were left as
// they were. Simple word matching, not AI. The first rule that matches wins, so the more
// particular words come first ("table lamp" is a lamp, "bedside table" a table, "sofa bed" a bed).

interface Kind { shape: ProductShape; category: ProductCategory }

const RULES: [RegExp, Kind][] = [
  [/\b(lamps?|lights?|lighting|pendants?|chandeliers?|sconces?|lanterns?)\b/, { shape: 'lamp', category: 'Lighting' }],
  [/\b(rugs?|carpets?|dhurries?|dhurrie|durries?|kilims?|runners?|mats?)\b/, { shape: 'rug', category: 'Rugs' }],
  [/\b(sofa ?beds?|day ?beds?|beds?|cots?|bunks?|mattress(es)?)\b/, { shape: 'bed', category: 'Beds' }],
  [/\b(tables?|desks?|nightstands?|night stands?|bedside|console|teapoy|plinths?)\b/, { shape: 'table', category: 'Tables' }],
  [/\b(sofas?|couch(es)?|settees?|love ?seats?|sectionals?|chaise|diwan|divan)\b/, { shape: 'sofa', category: 'Seating' }],
  [/\b(arm ?chairs?|chairs?|recliners?|rockers?|seats?)\b/, { shape: 'chair', category: 'Seating' }],
  [/\b(pou(f|ff|ffe)s?|ottomans?|stools?|beanbags?|bean bags?)\b/, { shape: 'round', category: 'Seating' }],
  [/\b(book ?cases?|book ?shelf|book ?shelves|shelf|shelves|shelving|etageres?)\b/, { shape: 'shelf', category: 'Storage' }],
  [/\b(wardrobes?|almirahs?|cupboards?|cabinets?|sideboards?|dressers?|chests?|drawers?|credenzas?|tv units?|consoles?)\b/, { shape: 'box', category: 'Storage' }],
  [/\b(planters?|plants?|pots?|vases?)\b/, { shape: 'round', category: 'Decor' }],
];

function match(text: string): Kind | null {
  const lower = text.toLowerCase();
  for (const [re, kind] of RULES) if (re.test(lower)) return kind;
  return null;
}

/** The shape and category the words suggest: the name first, then the notes; null if none do. */
export function kindFromWords(name: string, notes = ''): Kind | null {
  return match(name) ?? match(notes);
}
