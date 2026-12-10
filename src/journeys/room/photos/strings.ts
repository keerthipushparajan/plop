export const photoStrings = {
  title: 'Photos of the room',
  lede: 'Later these become your "before" pictures. plop. copies them into the room\'s folder and never changes your originals.',
  add: 'Add photos',
  addHint: 'Choose from your computer, or drop them here',
  listLabel: 'Room photos',
  alt: (n: number) => `Room photo ${n}`,
  remove: (n: number) => `Remove photo ${n}`,
  tipsTitle: 'Photos that work well for before and after',
  // ROOM-06.2
  tips: [
    'Stand in a corner and take in as much of the room as you can.',
    'Hold the camera at chest height, level, in landscape.',
    'Use the normal 1x lens, not wide-angle.',
    'Turn on the lights and open the curtains.',
  ],
  none: 'No photos yet.',
  added: (n: number) => (n === 1 ? 'Add a photo' : `Add ${n} photos`),
  removed: 'Remove a photo',
  removeNote: 'Removing a photo takes it off this list. The copy stays in the room\'s photos folder.',
};
