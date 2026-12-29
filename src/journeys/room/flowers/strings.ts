import type { FlowerKind, FlowerSize } from '../../../core/room/schema';

// PLACE-11: every word of a vase's Flowers section.
export const flowerStrings = {
  title: 'Flowers',
  add: 'Add flowers',
  none: 'No flowers',
  kinds: { roses: 'Roses', tulips: 'Tulips', daisies: 'Daisies', leafy: 'Leafy stems', pampas: 'Pampas' } satisfies Record<FlowerKind, string>,
  size: 'Size',
  sizes: { small: 'Small', medium: 'Medium', tall: 'Tall' } satisfies Record<FlowerSize, string>,
  colour: 'Colour',
  swatches: { '#D9483B': 'Red', '#F09A8E': 'Blush', '#F2B632': 'Yellow', '#FFFDF5': 'White', '#A98BC9': 'Lilac', '#6F9A5B': 'Green', '#E2C893': 'Straw' } as Record<string, string>,
  pick: 'Pick another colour',
  // Undo labels
  put: (kind: string, vase: string) => `${kind} in ${vase}`,
  took: (vase: string) => `Take the flowers out of ${vase}`,
  sized: (vase: string, size: string) => `${size} flowers in ${vase}`,
  coloured: (vase: string) => `Flower colour in ${vase}`,
};
