import { isBuiltInCategory, type BuiltInCategory, type PhotoAngle, type ProductCategory, type ProductSetting, type ProductShape } from '../../core/product/schema';

// Every word on the library screens (CLAUDE.md 8.3).
export const libraryStrings = {
  title: 'Your library',
  count: (n: number) => `${n} product${n === 1 ? '' : 's'} · shared by every project`,
  back: 'Back',
  search: 'Search by name, colour, notes...',
  searchLabel: 'Search the library',
  categoryLabel: 'Category',
  all: 'All',
  addProduct: 'Add product',
  emptyTitle: 'Your library is empty',
  emptyHint: 'Press Add product to bring in your first piece, from your own photos.',
  noMatch: 'Nothing matches. Try another word.',
  noPrice: 'No price yet',
  notUsed: 'Not used yet',
  usedIn: (places: string[]) => (places.length <= 2 ? places.join(', ') : `${places.slice(0, 2).join(', ')} and ${places.length - 2} more`),
  menu: (name: string) => `More for ${name}`,
  edit: 'Edit',
  duplicate: 'Duplicate',
  delete: 'Delete from library',
  toastAdded: 'Added to your library. Every project can use it now.',
  toastSaved: 'Changes saved.',
  toastDuplicated: (name: string) => `Made a copy: ${name}.`,
  toastDeleted: (name: string) => `${name} deleted from your library.`,
  undo: 'Undo',
  toastError: 'Something went wrong. Nothing was lost; please try again.',
  renameCategory: 'Rename',
  renameCategoryLabel: 'New name for this category',
  saveCategory: 'Save',
  cancel: 'Cancel',
  removeCategory: 'Remove category',
  keepCategory: 'Keep it',
  removeCategoryAsk: (name: string, n: number) => (n === 0 ? `Remove “${name}”?` : `Remove “${name}”? Its ${n} product${n === 1 ? '' : 's'} move to Other.`),
  toastCategoryRemoved: (name: string, n: number) => (n === 0 ? `“${name}” removed.` : `“${name}” removed. ${n} product${n === 1 ? '' : 's'} moved to Other.`),
};

export const addProductStrings = {
  title: 'Add a product',
  editTitle: 'Edit product',
  steps: ['Photos', 'Shape and size', 'Price and details', 'Notes'],
  cancel: 'Cancel',
  back: 'Back',
  next: 'Next',
  save: 'Save to library',
  saveEdit: 'Save changes',
  photosTitle: 'Photos',
  photosLede: 'Add the photos you have. A plain background works best. You can also skip photos and use the shape on its own.',
  choosePhotos: 'Choose photos from the computer',
  pasteHint: (keys: string) => `Copied a photo? Press ${keys} to paste it in.`,
  pasteFailed: "That couldn't be pasted. plop. takes JPEG, PNG and WebP pictures.",
  slotEmpty: { front: 'Needed for the look', side: 'Helps for chairs and sofas', back: 'If you have one', top: 'If you have one' } as Record<PhotoAngle, string>,
  removePhoto: (angle: string) => `Remove the ${angle.toLowerCase()} photo`,
  addPhoto: (angle: string) => `Add a ${angle.toLowerCase()} photo`,
  shapeTitle: 'Shape and size',
  shapeLede: 'plop. makes a shape of exactly this size and wraps your photos round it: front photo on the front, side on the sides.',
  shape: 'Shape',
  width: 'Width',
  depth: 'Depth',
  height: 'Height',
  detailsTitle: 'Price and details',
  detailsLede: 'Only the name is needed. Add the rest whenever you like.',
  name: 'Name',
  namePlaceholder: 'Velvet armchair',
  nameNeeded: 'Give it a name',
  newCategory: '+ New category…',
  newCategoryPlaceholder: 'Name your category',
  addCategory: 'Add',
  cancelCategory: 'Cancel',
  categoryExists: 'That category is already there. Pick it from the list.',
  category: 'Category',
  price: 'Price',
  priceProblem: 'That price doesn’t look right. Try something like 32,000.',
  from: 'Where it’s from (a reminder for you)',
  fromPlaceholder: 'Shop name or web address',
  fromHint: 'plop. only keeps this as a note. It never opens it.',
  notesTitle: 'Notes',
  notesLede: 'Describe how it looks and behaves, in your own words. plop. picks settings from everyday words, and you can change them.',
  notes: 'Notes',
  notesPlaceholderLight: 'Warm light, soft glow, needs power',
  notesPlaceholder: 'Deep velvet seat, drawers at the front',
  picked: (names: string[]) => `Picked from your notes: ${names.join(', ')}`,
  settings: 'Settings',
  light: 'Light',
  preview: 'Preview, to scale',
  previewLabel: (w: string, d: string, h: string) => `Preview of the product, ${w} wide, ${d} deep and ${h} high, beside a 1.7 metre person`,
  frontGoesHere: 'Front photo goes here',
  person: '1.7 m person',
  failed: 'Couldn’t save. Nothing was lost; please try again.',
};

const BUILT_IN_NAMES: Record<BuiltInCategory, string> = {
  Seating: 'Seating', Tables: 'Tables', Storage: 'Storage', Beds: 'Beds', Rugs: 'Rugs', Lighting: 'Lighting', Decor: 'Decor', Other: 'Other',
};
/** A category as shown: the built-in ones by their wording here, the user's own (PROD-02.7) as typed. */
export const categoryName = (c: ProductCategory): string => (isBuiltInCategory(c) ? BUILT_IN_NAMES[c] : c);

export const SHAPE_NAMES: Record<ProductShape, string> = {
  box: 'Box', sofa: 'Sofa', chair: 'Chair', table: 'Table', bed: 'Bed', rug: 'Rug', shelf: 'Shelf', lamp: 'Lamp', round: 'Round',
  mirror: 'Mirror', art: 'Wall art', plant: 'Plant', curtain: 'Curtain', cushion: 'Cushion',
};

export const ANGLE_NAMES: Record<PhotoAngle, string> = { front: 'Front', side: 'Side', back: 'Back', top: 'Top' };

export const SETTING_NAMES: Record<ProductSetting, string> = {
  power: 'Needs power', clear: 'Needs space in front (doors, drawers)', top: 'Can hold things on top',
  warm: 'Warm 2700K', neutral: 'Neutral 3500K', cool: 'Cool 4000K+', soft: 'Soft glow', focused: 'Focused', bright: 'Bright', dim: 'Dim',
};
export const FURNITURE_SETTINGS: ProductSetting[] = ['power', 'clear', 'top'];
export const LIGHT_SETTINGS: ProductSetting[] = ['warm', 'neutral', 'cool', 'soft', 'focused', 'bright', 'dim'];
