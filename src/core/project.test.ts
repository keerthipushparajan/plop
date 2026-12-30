import { describe, expect, it } from 'vitest';
import { newProjectFile, projectFileSchema, sortAndFilterProjects, type ProjectSummary } from './project';

const card = (name: string, lastOpenedAt: string): ProjectSummary => ({ folder: `/p/${name}`, name, rooms: 0, lastOpenedAt, cardColour: 0, missing: false, tooNew: false, unitSystem: 'metric', currency: 'INR', rates: {}, budget: null, paintPrices: {} });

describe('APP-01.2 Home lists projects newest opened first, with search', () => {
  const list = [card('Studio', '2026-12-01T10:00:00Z'), card('Our flat', '2026-12-10T09:00:00Z'), card("Amma's house", '2026-12-05T09:00:00Z')];
  it('APP-01.2 newest opened first', () => {
    expect(sortAndFilterProjects(list, '').map((p) => p.name)).toEqual(['Our flat', "Amma's house", 'Studio']);
  });
  it('APP-01.2 search filters by name, ignoring case and accents', () => {
    expect(sortAndFilterProjects(list, 'FLAT').map((p) => p.name)).toEqual(['Our flat']);
    expect(sortAndFilterProjects([card('Café', '2026-01-01T00:00:00Z')], 'cafe')).toHaveLength(1);
    expect(sortAndFilterProjects(list, 'nothing')).toEqual([]);
  });
});

describe('PROJ-01 project file', () => {
  it('PROJ-01.1 a new project file is valid and has no rooms yet', () => {
    const file = newProjectFile({ id: 'a', name: 'Our flat', createdAt: '2026-12-10T00:00:00Z', unitSystem: 'metric', currency: 'INR', cardColour: 2 });
    expect(projectFileSchema.parse(file)).toEqual(file);
    expect(file.rooms).toEqual([]);
  });
});
