// Lint rules, including the "dependencies point inward" rule from CLAUDE.md section 5.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

const nodeAndElectron = ['electron', 'fs', 'fs/*', 'path', 'os', 'child_process', 'node:*'].map((name) => ({
  group: [name],
  message: 'Only src/platform may touch Node, Electron or the disk (CLAUDE.md 5.1).',
}));
const layer = (folder, why) => ({ group: [`**/${folder}`, `**/${folder}/**`], message: why });

export default tseslint.config(
  { ignores: ['out/**', 'dist/**', 'node_modules/**', 'design/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ['src/core/**/*.ts'],
    ignores: ['src/core/**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...nodeAndElectron,
        { group: ['react', 'react-dom', 'three'], message: 'core is pure TypeScript (CLAUDE.md 5).' },
        layer('features', 'core uses nothing but itself.'),
        layer('journeys', 'core uses nothing but itself.'),
        layer('ui', 'core uses nothing but itself.'),
        layer('platform', 'core uses nothing but itself.'),
      ] }],
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...nodeAndElectron,
        layer('features', 'ui is shared design pieces only.'),
        layer('journeys', 'ui is shared design pieces only.'),
        layer('platform', 'ui never talks to the disk.'),
      ] }],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...nodeAndElectron,
        layer('journeys', 'features may use core and ui only.'),
        layer('platform', 'features reach the disk through the preload bridge only.'),
      ] }],
    },
  },
  {
    files: ['src/plan2d/**/*.{ts,tsx}', 'src/view3d/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...nodeAndElectron,
        layer('features', 'views read the model and send commands; they use core and ui only.'),
        layer('journeys', 'views read the model and send commands; they use core and ui only.'),
        layer('platform', 'views never talk to the disk.'),
      ] }],
    },
  },
  {
    files: ['src/journeys/**/*.{ts,tsx}', 'src/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...nodeAndElectron,
        layer('platform', 'screens reach the disk through the preload bridge only.'),
      ] }],
    },
  },
);
