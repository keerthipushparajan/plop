import { Vector3 } from 'three';
import type { Point } from '../core/room/geometry';

// The ONLY place plan coordinates become Three.js coordinates (CLAUDE.md 9.3).
// Plan: x right, y up the plan, height up from the floor, millimetres.
// Three.js: y is up. So plan (x, y, height) becomes three (x, height, -y). One unit = 1 mm.

export const toThree = (p: Point, heightMm = 0): Vector3 => new Vector3(p[0], heightMm, -p[1]);

/** Back from Three.js to plan coordinates with height: [x, y, height]. */
export const fromThree = (v: { x: number; y: number; z: number }): [number, number, number] => [v.x, -v.z, v.y];
