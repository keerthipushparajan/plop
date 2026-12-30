import type { CompassPoint } from '../core/room/light';

/** Words read out for the floor plan's own controls. */
export const planStrings = {
  compass: { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' } satisfies Record<CompassPoint, string>,
  north: (point: string) => `north arrow. wall a faces ${point}. drag it, or use the arrow keys, to turn it.`,
};
