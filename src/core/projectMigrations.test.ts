import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROJECT_SCHEMA_VERSION, projectFileSchema } from './project';
import { isOlderProject, upgradeProject } from './projectMigrations';

const v1 = readFileSync('tests/fixtures/projects/v1/project.plop.json', 'utf8');

describe('project file upgrades', () => {
  it('PROJ-05.2 a version 1 project opens with everything it had, and no exchange rates yet', () => {
    const old = JSON.parse(v1) as Record<string, unknown>;
    expect(projectFileSchema.parse(upgradeProject(old))).toEqual({ ...old, schemaVersion: PROJECT_SCHEMA_VERSION, rates: {} });
  });
  it('PROJ-05.2 knows an older file from a current one', () => {
    expect(isOlderProject(v1, PROJECT_SCHEMA_VERSION)).toBe(true);
    expect(isOlderProject(JSON.stringify({ schemaVersion: PROJECT_SCHEMA_VERSION }), PROJECT_SCHEMA_VERSION)).toBe(false);
    expect(isOlderProject('not json', PROJECT_SCHEMA_VERSION)).toBe(false);
  });
});
