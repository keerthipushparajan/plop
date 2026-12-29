import { describe, expect, it } from 'vitest';
import { takes, toolForSurface, toolForThing } from './tools';

const wall = { kind: 'wall', index: 0 } as const, floor = { kind: 'floor' } as const, ceiling = { kind: 'ceiling' } as const;

describe('VIEW-06 which tool a click opens', () => {
  it('VIEW-06.2 keeps the tool in use, and otherwise opens the one for what is on the surface, or Paint', () => {
    expect(toolForSurface('tiles', wall, undefined)).toBe('tiles');
    expect(toolForSurface('paint', wall, 'wallpaper')).toBe('paint');
    expect(toolForSurface(null, wall, undefined)).toBe('paint');
    expect(toolForSurface('lights', wall, 'wallpaper')).toBe('wallpaper');
    expect(toolForSurface(null, floor, 'wood')).toBe('tiles');
  });

  it('VIEW-06.2 wallpaper never lands on the floor, nor tiles on the ceiling', () => {
    expect(toolForSurface('wallpaper', floor, undefined)).toBe('tiles');
    expect(toolForSurface('tiles', ceiling, undefined)).toBe('wallpaper');
    expect(takes('wallpaper', floor)).toBe(false);
    expect(takes('tiles', ceiling)).toBe(false);
  });

  it('VIEW-06.3 a window opens Curtains; a door shows its details unless Curtains is open; Doors and sockets stays open', () => {
    expect(toolForThing(null, 'opening', 'window')).toBe('curtains');
    expect(toolForThing('paint', 'opening', 'door')).toBeNull();
    expect(toolForThing('curtains', 'opening', 'door')).toBe('curtains');
    expect(toolForThing('doors', 'opening', 'window')).toBe('doors');
  });

  it('VIEW-06.4 products, fixed features and sockets show their own details', () => {
    expect(toolForThing('paint', 'product')).toBeNull();
    expect(toolForThing('doors', 'product')).toBeNull();
    expect(toolForThing('paint', 'fixed')).toBeNull();
    expect(toolForThing('doors', 'socket')).toBe('doors');
  });
});
