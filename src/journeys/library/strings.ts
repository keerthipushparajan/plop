import { isBuiltInCategory, type BuiltInCategory, type PhotoAngle, type ProductCategory, type ProductSetting, type ProductShape } from '../../core/product/schema';

// Every word on the library screens (CLAUDE.md 8.3).
export const libraryStrings = {
  title: 'your library.',
  count: (n: number) => `${n} product${n === 1 ? '' : 's'} · shared by every project`,
  back: 'back',
  search: 'search by name, colour, notes...',
  searchLabel: 'search the library',
  categoryLabel: 'category',
  all: 'all',
  addProduct: 'add product',
  emptyTitle: 'nothing here... yet.',
  emptyHint: 'press add product to bring in your first piece, from your own photos.',
  noMatch: 'nothing matches. try another word.',
  noPrice: 'no price yet',
  notUsed: 'not used yet',
  usedIn: (places: string[]) => (places.length <= 2 ? places.join(', ') : `${places.slice(0, 2).join(', ')} and ${places.length - 2} more`),
  menu: (name: string) => `more for ${name}`,
  more: 'more',
  edit: 'edit',
  duplicate: 'duplicate',
  delete: 'delete from library',
  toastAdded: 'plop. it\'s in your library. every project can use it now.',
  toastSaved: 'saved. all good.',
  toastDuplicated: (name: string) => `plop. made a copy: ${name}.`,
  toastDeleted: (name: string) => `${name} deleted from your library.`,
  undo: 'undo',
  toastError: 'something went wrong. nothing was lost; please try again.',
  renameCategory: 'rename',
  renameCategoryLabel: 'new name for this category',
  saveCategory: 'save',
  cancel: 'cancel',
  removeCategory: 'remove category',
  keepCategory: 'keep it',
  removeCategoryAsk: (name: string, n: number) => (n === 0 ? `remove “${name}”?` : `remove “${name}”? its ${n} product${n === 1 ? '' : 's'} move to other.`),
  toastCategoryRemoved: (name: string, n: number) => (n === 0 ? `“${name}” removed.` : `“${name}” removed. ${n} product${n === 1 ? '' : 's'} moved to other.`),
};

/** FIN-09.14 / 09.15: curtains are made from fabric, like wallpaper and tiles. */
export const curtainNoteStrings = {
  fresh: 'curtains are made from their fabric. add a photo of the fabric (a close-up works best), then click a window, door or archway in a room to hang it.',
  old: 'curtains are now made from their fabric and hung on a window, door or archway. this one stays as it is. to hang it the new way, make a fabric from its photo, or from a close-up of the cloth.',
  button: 'make a curtain fabric',
  ready: (name: string) => `${name} is ready. click a window, door or archway in a room to hang it.`,
};

/** PROD-02.9: Tidy the cut-out (wording from the mockup Keerthi approved, 14 December 2026). */
export const tidyStrings = {
  open: 'tidy the cut-out',
  openHint: 'click parts of the photo to keep them in the cartoon or leave them out.',
  title: 'tidy the cut-out.',
  lede: 'click a piece to keep it or remove it. drag across the photo to do many at once.',
  photos: 'photos',
  photoName: (angle: string) => `${angle} photo`,
  box: 'draw a box',
  pieceSize: 'piece size',
  big: 'big pieces',
  small: 'small pieces',
  undo: 'undo',
  startAgain: 'start again',
  photoLabel: 'product photo. faded, striped parts are left out of the cartoon.',
  how: 'bright = kept. faded with stripes = left out. draw a box and plop. looks again, only inside your box.',
  cartoon: 'your cartoon',
  cutout: 'the cut-out',
  cutoutLabel: 'the cut-out on a checkered background',
  saved: 'saved with the product as a few clicks, not as a new picture.',
  use: 'use this cut-out',
  back: 'back',
  loading: 'splitting the photo into pieces…',
  failed: "this photo couldn't be opened.",
};

/** VIEW-05.19: the measurements only an L-shaped sofa has. */
export const cornerStrings = {
  side: 'which end is the long part?',
  sides: { left: 'left', right: 'right' },
  longWidthMm: 'long part, width',
  seatDepthMm: 'other end, depth',
  seatHeightMm: 'seat height',
  hint: 'left and right as you look at the sofa. plop. starts with a guess from your photos. type over it if you know better.',
};

export const addProductStrings = {
  title: 'add a product.',
  editTitle: 'edit product.',
  steps: ['photos', 'shape and size', 'price and details', 'notes'],
  cancel: 'cancel',
  back: 'back',
  next: 'next',
  save: 'save to library',
  saveEdit: 'save changes',
  photosTitle: 'photos.',
  photosLede: 'add the photos you have. a plain background works best. you can also skip photos and use the shape on its own.',
  choosePhotos: 'choose photos from the computer',
  pasteHint: (keys: string) => `copied a photo? click the box it belongs in, then press ${keys} to paste it in.`,
  pasteFailed: "that couldn't be pasted. plop. takes jpeg, png and webp pictures.",
  slotEmpty: { front: 'needed for the look', side: 'helps for chairs and sofas', back: 'if you have one', top: 'if you have one' } as Record<PhotoAngle, string>,
  removePhoto: (angle: string) => `remove the ${angle.toLowerCase()} photo`,
  /** PROD-01.10 */
  pasteFull: 'all four boxes are full. click the one you want to replace, then paste again.',
  pasteHere: (angle: string) => `paste the ${angle} photo here`,
  replaceHere: (angle: string) => `replace the ${angle} photo`,
  slotPaste: 'paste here',
  slotReplace: 'paste to swap',
  browse: 'browse',
  browseFor: (angle: string) => `browse for the ${angle} photo`,
  shapeTitle: 'shape and size.',
  shapeLede: 'plop. makes a shape of exactly this size and wraps your photos round it: front photo on the front, side on the sides.',
  shape: 'shape',
  width: 'width',
  depth: 'depth',
  height: 'height',
  detailsTitle: 'price and details.',
  detailsLede: 'only the name is needed. add the rest whenever you like.',
  name: 'name',
  namePlaceholder: 'velvet armchair',
  nameNeeded: 'give it a name',
  newCategory: '+ new category…',
  newCategoryPlaceholder: 'name your category',
  addCategory: 'add',
  cancelCategory: 'cancel',
  categoryExists: 'that category is already there. pick it from the list.',
  category: 'category',
  price: 'price',
  priceProblem: 'that price doesn’t look right. try something like 32,000.',
  from: 'where it’s from (a reminder for you)',
  fromPlaceholder: 'shop name or web address',
  fromHint: 'plop. only keeps this as a note. it never opens it.',
  notesTitle: 'notes.',
  notesLede: 'describe how it looks and behaves, in your own words. plop. picks settings from everyday words, and you can change them.',
  notes: 'notes',
  notesPlaceholderLight: 'warm light, soft glow, needs power',
  notesPlaceholder: 'deep velvet seat, drawers at the front',
  picked: (names: string[]) => `picked from your notes: ${names.join(', ')}`,
  settings: 'settings',
  light: 'light',
  preview: 'preview, to scale',
  previewLabel: (w: string, d: string, h: string) => `preview of the product, ${w} wide, ${d} deep and ${h} high, beside a 1.7 metre person`,
  frontGoesHere: 'front photo goes here',
  person: '1.7 m person',
  cartoonPreview: 'in your room',
  cartoonPreviewLabel: 'how this product will look in your room, turning slowly',
  failed: 'couldn’t save. nothing was lost; please try again.',
};

const BUILT_IN_NAMES: Record<BuiltInCategory, string> = {
  Seating: 'seating', Tables: 'tables', Storage: 'storage', Beds: 'beds', Rugs: 'rugs', Lighting: 'lighting', Decor: 'decor', Other: 'other',
};
/** A category as shown: the built-in ones by their wording here, the user's own (PROD-02.7) as typed. */
export const categoryName = (c: ProductCategory): string => (isBuiltInCategory(c) ? BUILT_IN_NAMES[c] : c);

export const SHAPE_NAMES: Record<ProductShape, string> = {
  box: 'box', sofa: 'sofa', lsofa: 'l-shaped sofa', chair: 'chair', table: 'table', bed: 'bed', rug: 'rug', shelf: 'shelf', lamp: 'lamp', round: 'round',
  mirror: 'mirror', art: 'wall art', plant: 'plant', curtain: 'curtain', cushion: 'cushion',
};

export const ANGLE_NAMES: Record<PhotoAngle, string> = { front: 'front', side: 'side', back: 'back', top: 'top' };

export const SETTING_NAMES: Record<ProductSetting, string> = {
  power: 'needs power', clear: 'needs space in front (doors, drawers)', top: 'can hold things on top',
  warm: 'warm 2700k', neutral: 'neutral 3500k', cool: 'cool 4000K+', soft: 'soft glow', focused: 'focused', bright: 'bright', dim: 'dim',
};
export const FURNITURE_SETTINGS: ProductSetting[] = ['power', 'clear', 'top'];
export const LIGHT_SETTINGS: ProductSetting[] = ['warm', 'neutral', 'cool', 'soft', 'focused', 'bright', 'dim'];

// PROD-05: Add many products (Keerthi's design, 14 December 2026).
export const bulkAddStrings = {
  open: 'add many',
  crumb: 'add many products',
  title: 'add many products.',
  lede: 'one photo for each product. fill in the sizes below, then add them all at once. each row can take more photos (side, back, top).',
  drop: 'drop photos here, paste them, or',
  pick: 'pick photos',
  pickMore: 'pick more photos',
  pickHint: 'pick 20, 50, as many as you like. each one becomes its own product.',
  count: (n: number) => `${n} product${n === 1 ? '' : 's'}, one below the other`,
  row: (n: number) => `product ${n}`,
  photoOf: (n: number) => `photo of product ${n}`,
  addAngle: (angle: string, n: number) => `add a ${angle.toLowerCase()} photo of product ${n}`,
  removeAngle: (angle: string, n: number) => `remove the ${angle.toLowerCase()} photo of product ${n}`,
  name: 'name',
  namePlaceholder: 'name it',
  nameNeeded: 'give it a name',
  curtainRow: 'curtains are made from fabric: click a window, door or archway in a room and add the fabric there.',
  category: 'category',
  width: 'width',
  depth: 'depth',
  height: 'height',
  sizeNeeded: 'type its size',
  price: 'price',
  priceProblem: 'type a number',
  leaveOut: (n: number) => `leave product ${n} out`,
  duplicateRow: (n: number) => `duplicate product ${n} (for another size)`,
  /** PROD-02.9.1: Tidy the cut-out from an Add many row. */
  tidyRow: (n: number) => `tidy the cut-out of product ${n}`,
  tidiedRow: (n: number) => `tidy the cut-out of product ${n} (tidied)`,
  none: 'no products yet',
  ready: (n: number) => `${n} product${n === 1 ? '' : 's'} ready to add`,
  needs: (n: number) => `${n} need${n === 1 ? 's' : ''} a name or size (marked in orange)`,
  addAll: (n: number) => (n ? `add all ${n} to library` : 'add all to library'),
  adding: 'adding…',
  added: (n: number) => `${n} product${n === 1 ? '' : 's'} added to your library... time to decorate!`,
  failed: 'couldn’t add them. nothing was lost; please try again.',
  cancel: 'cancel',
  leaveAsk: (n: number) => `leave without adding ${n} product${n === 1 ? '' : 's'}?`,
  leave: 'leave',
  stay: 'stay',
};
