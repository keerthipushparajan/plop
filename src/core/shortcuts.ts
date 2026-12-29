// Keyboard shortcuts are defined once, with a platform-neutral modifier: Ctrl on Windows,
// Cmd on Mac (CLAUDE.md 6.5).

export interface Shortcut {
  key: string;
  primary: boolean;
  shift?: boolean;
}

export const SHORTCUTS = {
  save: { key: 's', primary: true },
  undo: { key: 'z', primary: true },
  redo: { key: 'y', primary: true },
  redoAlt: { key: 'z', primary: true, shift: true },
  copy: { key: 'c', primary: true },
  paste: { key: 'v', primary: true },
} as const satisfies Record<string, Shortcut>;

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export function matchesShortcut(event: KeyLike, shortcut: Shortcut, platform: 'windows' | 'mac' | 'linux'): boolean {
  const primary = platform === 'mac' ? event.metaKey : event.ctrlKey;
  const other = platform === 'mac' ? event.ctrlKey : event.metaKey;
  return primary === shortcut.primary && !other && !event.altKey && event.shiftKey === Boolean(shortcut.shift) && event.key.toLowerCase() === shortcut.key;
}

/** How to show a shortcut to people, e.g. "Ctrl+S" or "⌘S". */
export function shortcutLabel(shortcut: Shortcut, platform: 'windows' | 'mac' | 'linux'): string {
  const key = shortcut.key.toUpperCase();
  if (platform === 'mac') return `${shortcut.shift ? '⇧' : ''}${shortcut.primary ? '⌘' : ''}${key}`;
  return [shortcut.primary ? 'Ctrl' : '', shortcut.shift ? 'Shift' : '', key].filter(Boolean).join('+');
}
