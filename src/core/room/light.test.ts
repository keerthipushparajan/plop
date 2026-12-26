import { describe, expect, it } from 'vitest';
import { compassPoint, defaultLight, FINISH_SHINE, isLight, kelvinHex, lampShows, letsDaylightIn, lightOf, northOnPlan, wallAFacing, MAX_REAL_LIGHTS, realLights, sunAt, sunThrough, timeName, tidyLumens, wallBearings } from './light';
import type { RoomShape } from './schema';

const box: RoomShape = { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 };

describe('lights (LIGHT-01)', () => {
  it('LIGHT-01.0 Lighting products and anything drawn as a lamp are lights', () => {
    expect(isLight({ category: 'Lighting', shape: 'box' })).toBe(true);
    expect(isLight({ category: 'Decor', shape: 'lamp' })).toBe(true);
    expect(isLight({ category: 'Decor', shape: 'box' }, 'lamp')).toBe(true);
    expect(isLight({ category: 'Seating', shape: 'sofa' })).toBe(false);
  });

  it('LIGHT-01.0 a new light starts on, warm, 800 lm hanging, 450 lm floor lamp, 300 lm otherwise', () => {
    expect(defaultLight('ceiling', 400)).toEqual({ on: true, lumens: 800, kelvin: 2700 });
    expect(defaultLight('floor', 1600)).toEqual({ on: true, lumens: 450, kelvin: 2700 });
    expect(defaultLight('floor', 999)).toEqual({ on: true, lumens: 300, kelvin: 2700 });
    expect(defaultLight('wall', 1600).lumens).toBe(300);
    expect(lightOf({ mount: 'floor', light: { on: false, lumens: 60, kelvin: 4000 } }, 1600)).toEqual({ on: false, lumens: 60, kelvin: 4000 });
  });

  it('LIGHT-01.4 brightness stays between 50 and 10,000 lm, whole numbers', () => {
    expect(tidyLumens(10)).toBe(50);
    expect(tidyLumens(12345)).toBe(10000);
    expect(tidyLumens(812.6)).toBe(813);
  });

  it('LIGHT-01.0 warm bulbs are orange, daylight bulbs nearly white', () => {
    const warm = kelvinHex(2700);
    const day = kelvinHex(6500);
    expect(warm.slice(1, 3)).toBe('FF');
    expect(parseInt(warm.slice(5, 7), 16)).toBeLessThan(200);
    expect(parseInt(day.slice(5, 7), 16)).toBeGreaterThan(240);
  });

  it('LIGHT-01.3 a lamp shows a quarter as much in full daylight as at night', () => {
    expect(lampShows(1)).toBeCloseTo(0.25);
    expect(lampShows(0)).toBe(1);
  });

  it('LIGHT-03.1 only the 12 brightest lights that are on really light the room', () => {
    const lights = Array.from({ length: 15 }, (_, i) => ({ id: i, light: { on: i !== 14, lumens: 100 + i, kelvin: 2700 } }));
    const real = realLights(lights);
    expect(real).toHaveLength(MAX_REAL_LIGHTS);
    expect(real.map((l) => l.id)).not.toContain(14);
    expect(real.map((l) => l.id)).not.toContain(0);
  });
});

describe('day and night (LIGHT-02)', () => {
  it('LIGHT-02.1 names the time of day', () => {
    expect(timeName(8)).toBe('morning');
    expect(timeName(13)).toBe('midday');
    expect(timeName(17.5)).toBe('evening');
    expect(timeName(22)).toBe('night');
  });

  it('LIGHT-02.3 the sun is east in the morning, south at noon, west in the evening, gone at night', () => {
    expect(sunAt(6).bearingDeg).toBe(90);
    expect(sunAt(12).bearingDeg).toBe(180);
    expect(sunAt(18).bearingDeg).toBe(270);
    expect(sunAt(12).elevationDeg).toBeCloseTo(65);
    expect(sunAt(13).daylight).toBe(1);
    expect(sunAt(22).daylight).toBe(0);
    expect(sunAt(17.5).warmth).toBeGreaterThan(0.5);
    expect(sunAt(12).warmth).toBe(0);
  });

  it('LIGHT-02.3 every wall faces its own way, worked out from wall A', () => {
    // Rectangle: wall A along the bottom of the plan, then round the room anticlockwise.
    const north = wallBearings(box, 0);
    expect(north).toHaveLength(4);
    expect(new Set(north.map(compassPoint))).toEqual(new Set(['N', 'E', 'S', 'W']));
    expect(north[0]).toBe(0);
    expect(north[2]).toBe(180);
    // Turning the room turns every wall the same way.
    const east = wallBearings(box, 90);
    north.forEach((b, i) => expect(east[i]).toBe((b + 90) % 360));
    expect(compassPoint(359)).toBe('N');
    expect(compassPoint(-45)).toBe('NW');
  });

  it('LIGHT-02.3 sun comes in through a window that faces it, not one facing away', () => {
    expect(sunThrough(90, sunAt(8))).toBeGreaterThan(0.6);
    expect(sunThrough(270, sunAt(8))).toBe(0);
    expect(sunThrough(180, sunAt(12))).toBeCloseTo(1);
    expect(sunThrough(180, sunAt(22))).toBe(0);
  });

  it('LIGHT-02.4 finishes go from flat chalk to shiny gloss', () => {
    const order = ['chalk', 'matte', 'eggshell', 'satin', 'gloss'] as const;
    for (let i = 1; i < order.length; i++) {
      expect(FINISH_SHINE[order[i]!].shininess).toBeGreaterThan(FINISH_SHINE[order[i - 1]!].shininess);
      expect(FINISH_SHINE[order[i]!].specular).toBeGreaterThan(FINISH_SHINE[order[i - 1]!].specular);
    }
  });
});

describe('which way the room faces (ROOM-09)', () => {
  it('ROOM-09.1 any wall can be answered for; plop. works out wall A and the rest', () => {
    // Wall B is clockwise from wall A, so if B faces west (270), A faces south (180).
    expect(wallAFacing(box, 1, 270)).toBe(180);
    expect(wallBearings(box, 180)[1]).toBe(270);
    expect(wallAFacing(box, 0, 45)).toBe(45);
    expect(wallAFacing(box, 3, 270)).toBe(0);
  });
  it('ROOM-09.3 the north arrow points up when wall A (the top wall) faces north, and right when it faces west', () => {
    expect(northOnPlan(box, 0)).toBeCloseTo(0);
    expect(northOnPlan(box, 270)).toBeCloseTo(90);
    expect(northOnPlan(box, 90)).toBeCloseTo(270);
  });
  it('LIGHT-02.7 windows and glass doors let daylight in; solid doors, archways and hidden ones do not', () => {
    const o = (kind: 'window' | 'door' | 'archway', glass = false, hidden = false) => letsDaylightIn({ kind, glass, hidden });
    expect([o('window'), o('door', true), o('door'), o('archway'), o('window', false, true), o('door', true, true)]).toEqual([true, true, false, false, false, false]);
  });
});
