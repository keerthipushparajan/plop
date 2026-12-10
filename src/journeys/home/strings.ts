export const homeStrings = {
  title: 'Your projects',
  search: 'Search projects',
  newProject: 'New project',
  emptyTitle: 'Your first room starts here',
  emptyHint: 'Press New project to begin.',
  comingSoon: 'Making projects arrives in the next test version of plop.',
  unitsChip: (unit: 'metric' | 'imperial', symbol: string, code: string) =>
    `${unit === 'metric' ? 'mm' : 'ft·in'} · ${symbol} ${code}`,
  unitsChipLabel: 'Your units and currency',
};
