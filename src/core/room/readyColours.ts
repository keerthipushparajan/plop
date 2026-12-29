/** FIN-01.6: ready-made colours to start from, before you have saved any of your own. Paint data, not app colours. */
export const READY_COLOURS: readonly { name: string; hex: string }[] = [
  { name: 'oat milk', hex: '#F2E6D3' }, { name: 'butter', hex: '#F6D97A' }, { name: 'peach', hex: '#F0B48F' },
  { name: 'terracotta', hex: '#C9764E' }, { name: 'tomato', hex: '#C8452E' }, { name: 'dusty pink', hex: '#DDA7A5' },
  { name: 'sage', hex: '#8FAE8B' }, { name: 'olive', hex: '#6C7A32' }, { name: 'teal', hex: '#2F7471' },
  { name: 'sky', hex: '#A9C6DC' }, { name: 'violet', hex: '#8B729C' }, { name: 'ink blue', hex: '#2F3E5C' },
];

/** A ready-made colour's name as plop. writes it now: rooms painted before 0.37.0 saved it with a capital. Any other name stays as typed. */
export const paintNameShown = (paint: { name: string; hex: string }): string => READY_COLOURS.find((c) => c.hex === paint.hex && c.name === paint.name.toLowerCase())?.name ?? paint.name;
