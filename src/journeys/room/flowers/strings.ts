import type { FlowerKind, FlowerSize } from '../../../core/room/schema';

// PLACE-11: every word of a vase's Flowers section.
export const flowerStrings = {
  title: 'flowers',
  add: 'add flowers',
  none: 'no flowers',
  kinds: { roses: 'roses', tulips: 'tulips', daisies: 'daisies', leafy: 'leafy stems', pampas: 'pampas' } satisfies Record<FlowerKind, string>,
  size: 'size',
  sizes: { small: 'small', medium: 'medium', tall: 'tall' } satisfies Record<FlowerSize, string>,
  colour: 'colour',
  swatches: { '#D9483B': 'red', '#F09A8E': 'blush', '#F2B632': 'yellow', '#FFFDF5': 'white', '#A98BC9': 'lilac', '#6F9A5B': 'green', '#E2C893': 'straw' } as Record<string, string>,
  pick: 'pick another colour',
  // Undo labels
  put: (kind: string, vase: string) => `${kind} in ${vase}`,
  took: (vase: string) => `take the flowers out of ${vase}`,
  sized: (vase: string, size: string) => `${size} flowers in ${vase}`,
  coloured: (vase: string) => `flower colour in ${vase}`,
};
