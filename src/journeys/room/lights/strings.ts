import type { CompassPoint, TimeName } from '../../../core/room/light';

// LIGHT-01 / LIGHT-02: every word of the lights panel, a light's details and the Time of day box.
export const lightStrings = {
  section: 'light',
  open: 'lights and time of day',
  title: 'lights.',
  intro: 'switch each light on or off. drag the time of day in the 3d view to see the room from morning to night.',
  none: 'no lights in this room yet. anything from your library in lighting, or drawn as a lamp, is a light.',
  facts: (lumens: number, kelvin: number) => `${lumens.toLocaleString('en-GB')} lm · ${kelvin} K`,
  allOn: 'all lights on',
  allOff: 'all lights off',
  allOnLabel: 'switch all lights on',
  allOffLabel: 'switch all lights off',
  switchedOn: (name: string) => `switch on ${name}`,
  switchedOff: (name: string) => `switch off ${name}`,
  // LIGHT-02.3
  facingNote: 'this sets where the sun comes from.',
  facingLabel: (point: string) => `wall a faces ${point}`,
  compass: { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' } satisfies Record<CompassPoint, string>,
  windowFaces: (name: string, wall: string, point: string) => `${name} on wall ${wall} faces ${point}.`,
  // LIGHT-01.2 / 01.4: in a light's details
  bulb: 'light',
  lightSwitch: 'light on',
  brightness: 'brightness (lumens)',
  brightnessLabel: (name: string, lm: number) => `${name} brightness ${lm} lm`,
  warmth: 'warmth',
  warmths: { 2700: 'warm', 3000: 'soft', 4000: 'neutral', 6500: 'daylight' } as Record<number, string>,
  warmthLabel: (name: string, what: string) => `${name} warmth ${what}`,
  // LIGHT-02.1
  timeOfDay: 'time of day',
  times: { morning: 'morning', midday: 'midday', evening: 'evening', night: 'night' } satisfies Record<TimeName, string>,
};
