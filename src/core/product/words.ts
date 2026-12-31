import type { ProductCategory, ProductShape } from './schema';

// VIEW-05.13: everyday words in a product's name (then its notes) suggest its cartoon shape and
// category, so "Leopard side table" is drawn as a table even if Box and Seating were left as
// they were. Simple word matching, not AI. The first rule that matches wins, so the more
// particular words come first ("table lamp" is a lamp, "bedside table" a table, "sofa bed" a bed).

interface Kind { shape: ProductShape; category: ProductCategory }

const RULES: [RegExp, Kind][] = [
  // PROD-02.6: mirrors, wall art, curtains, cushions and plants come first ("wall lamp" stays a lamp
  // below only if no earlier word matches; "mirror" wins in "dressing table mirror").
  [/\b(mirrors?)\b/, { shape: 'mirror', category: 'Decor' }],
  [/\b(wall ?art|paintings?|prints?|posters?|frames?|canvas(es)?|artworks?|art)\b/, { shape: 'art', category: 'Decor' }],
  [/\b(curtains?|drapes?|drapery|blinds?|sheers?)\b/, { shape: 'curtain', category: 'Decor' }],
  [/\b(lamps?|lights?|lighting|pendants?|chandeliers?|sconces?|lanterns?)\b/, { shape: 'lamp', category: 'Lighting' }],
  [/\b(rugs?|carpets?|dhurries?|dhurrie|durries?|kilims?|runners?|mats?)\b/, { shape: 'rug', category: 'Rugs' }],
  [/\b(cushions?|pillows?|throws?|bolsters?)\b/, { shape: 'cushion', category: 'Decor' }],
  [/\b(plants?|planters?|monsteras?|ferns?|palms?|succulents?|bonsais?)\b/, { shape: 'plant', category: 'Decor' }],
  // VIEW-05.19: "L-shaped sofa", "corner sofa", "sectional" (but an L-shaped desk, or a table for one, isn't).
  [/^(?!.*\b(tables?|desks?|console|covers?|slipcovers?)\b).*(\bl[- ]?(shaped?|type)?[- ]?(sofas?|couch(es)?|settees?)\b|\b(sofas?|couch(es)?|settees?)\b.*\bl[- ]?shaped?\b|\bl[- ]?shaped?\b.*\b(sofas?|couch(es)?|settees?)\b|\bcorner (sofas?|couch(es)?|settees?)\b|\bsectionals?\b|\b(sofas?|couch(es)?) with (a )?chaise\b|\bchaise (sofas?|couch(es)?)\b)/s, { shape: 'lsofa', category: 'Seating' }],
  [/\b(sofa ?beds?|day ?beds?|beds?|cots?|bunks?|mattress(es)?)\b/, { shape: 'bed', category: 'Beds' }],
  [/\b(tables?|desks?|nightstands?|night stands?|bedside|console|teapoy|plinths?)\b/, { shape: 'table', category: 'Tables' }],
  [/\b(sofas?|couch(es)?|settees?|love ?seats?|chaise|diwan|divan)\b/, { shape: 'sofa', category: 'Seating' }],
  [/\b(arm ?chairs?|chairs?|recliners?|rockers?|seats?)\b/, { shape: 'chair', category: 'Seating' }],
  [/\b(pou(f|ff|ffe)s?|ottomans?|stools?|beanbags?|bean bags?)\b/, { shape: 'round', category: 'Seating' }],
  [/\b(book ?cases?|book ?shelf|book ?shelves|shelf|shelves|shelving|etageres?)\b/, { shape: 'shelf', category: 'Storage' }],
  [/\b(wardrobes?|almirahs?|cupboards?|cabinets?|sideboards?|dressers?|chests?|drawers?|credenzas?|tv units?|consoles?)\b/, { shape: 'box', category: 'Storage' }],
  [/\b(pots?|vases?)\b/, { shape: 'round', category: 'Decor' }],
];

function match(text: string): Kind | null {
  const lower = text.toLowerCase();
  for (const [re, kind] of RULES) if (re.test(lower)) return kind;
  return null;
}

/**
 * FIN-09.14: is this name a curtain, made from fabric in the room rather than added as a product?
 * Blinds aren't gathered fabric, and rods, hooks and tie-backs aren't the curtain itself.
 */
export function isCurtainName(name: string): boolean {
  const lower = name.toLowerCase();
  return /\b(curtains?|drapes?|drapery|sheers?)\b/.test(lower) && !/\b(rods?|poles?|rails?|hooks?|rings?|finials?|ties?|tie ?-?backs?|hold ?-?backs?)\b/.test(lower);
}

/** The shape and category the words suggest: the name first, then the notes; null if none do. */
export function kindFromWords(name: string, notes = ''): Kind | null {
  return match(name) ?? match(notes);
}
