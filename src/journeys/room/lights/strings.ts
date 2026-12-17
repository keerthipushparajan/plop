import type { CompassPoint, TimeName } from '../../../core/room/light';

// LIGHT-01 / LIGHT-02: every word of the lights panel, a light's details and the Time of day box.
export const lightStrings = {
  section: 'Light',
  open: 'Lights and time of day',
  title: 'Lights',
  intro: 'Switch each light on or off. Drag the time of day in the 3D view to see the room from morning to night.',
  none: 'No lights in this room yet. Anything from your library in Lighting, or drawn as a lamp, is a light.',
  facts: (lumens: number, kelvin: number) => `${lumens.toLocaleString('en-GB')} lm · ${kelvin} K`,
  allOn: 'All lights on',
  allOff: 'All lights off',
  allOnLabel: 'Switch all lights on',
  allOffLabel: 'Switch all lights off',
  switchedOn: (name: string) => `Switch on ${name}`,
  switchedOff: (name: string) => `Switch off ${name}`,
  // LIGHT-02.3
  facing: 'Which way does wall A face?',
  facingNote: 'This sets where the sun comes from.',
  notSet: 'Not set yet, so plop. takes wall A as facing north.',
  facingLabel: (point: string) => `Wall A faces ${point}`,
  compass: { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' } satisfies Record<CompassPoint, string>,
  windowFaces: (name: string, wall: string, point: string) => `${name} on wall ${wall} faces ${point}.`,
  // LIGHT-01.2 / 01.4: in a light's details
  bulb: 'Light',
  lightSwitch: 'Light on',
  brightness: 'Brightness (lumens)',
  brightnessLabel: (name: string, lm: number) => `${name} brightness ${lm} lm`,
  warmth: 'Warmth',
  warmths: { 2700: 'Warm', 3000: 'Soft', 4000: 'Neutral', 6500: 'Daylight' } as Record<number, string>,
  warmthLabel: (name: string, what: string) => `${name} warmth ${what}`,
  // LIGHT-02.1
  timeOfDay: 'Time of day',
  times: { morning: 'Morning', midday: 'Midday', evening: 'Evening', night: 'Night' } satisfies Record<TimeName, string>,
};
