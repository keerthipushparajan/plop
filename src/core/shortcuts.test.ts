import { describe, expect, it } from 'vitest';
import { matchesShortcut, SHORTCUTS, shortcutLabel } from './shortcuts';

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) =>
  ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });

describe('APP-03.1 Ctrl+S on Windows, Cmd+S on Mac', () => {
  it('APP-03.1 Ctrl+S saves on Windows, Cmd+S on Mac', () => {
    expect(matchesShortcut(key('s', { ctrlKey: true }), SHORTCUTS.save, 'windows')).toBe(true);
    expect(matchesShortcut(key('S', { ctrlKey: true }), SHORTCUTS.save, 'windows')).toBe(true);
    expect(matchesShortcut(key('s', { metaKey: true }), SHORTCUTS.save, 'mac')).toBe(true);
  });
  it('APP-03.1 other combinations do not save', () => {
    expect(matchesShortcut(key('s'), SHORTCUTS.save, 'windows')).toBe(false);
    expect(matchesShortcut(key('s', { metaKey: true }), SHORTCUTS.save, 'windows')).toBe(false);
    expect(matchesShortcut(key('s', { ctrlKey: true }), SHORTCUTS.save, 'mac')).toBe(false);
    expect(matchesShortcut(key('s', { ctrlKey: true, shiftKey: true }), SHORTCUTS.save, 'windows')).toBe(false);
  });
  it('APP-03.1 labels read naturally on each computer', () => {
    expect(shortcutLabel(SHORTCUTS.save, 'windows')).toBe('Ctrl+S');
    expect(shortcutLabel(SHORTCUTS.save, 'mac')).toBe('⌘S');
  });
});
