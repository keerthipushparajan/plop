import type { Product } from '../product/schema';
import { kindFromWords } from '../product/words';
import type { FlowerKind, Flowers, FlowerSize } from './schema';

// PLACE-11: generic flowers standing in a vase. Pure maths, no Three.js: which products take
// flowers, and where each stem and bloom goes. Coordinates are the vase's own, in millimetres:
// x to its right, y up from the vase's foot, z towards its front (as the cartoon parts are).

/** PLACE-11.2a: each kind's usual colour, used until another is picked. */
export const FLOWER_COLOURS: Record<FlowerKind, string> = { roses: '#D9483B', tulips: '#F2B632', daisies: '#FFFDF5', leafy: '#6F9A5B', pampas: '#E2C893' };
/** PLACE-11.2: the swatches offered for every kind (each kind's usual colour is one of them). */
export const FLOWER_SWATCHES = ['#D9483B', '#F09A8E', '#F2B632', '#FFFDF5', '#A98BC9', '#6F9A5B', '#E2C893'] as const;

/** PLACE-11.4: "Glass vase", "Ginger jar", "Milk jug", "Bottle". */
const VASE_WORDS = /\b(vases?|jars?|jugs?|bottles?)\b/i;

/**
 * PLACE-11.4: 'vase' shows the Flowers section, 'decor' only a button that opens it, null neither.
 * The name comes before the notes: a side table that "looks good with a vase" isn't one.
 */
export function takesFlowers(p: Pick<Product, 'name' | 'notes' | 'category'>): 'vase' | 'decor' | null {
  const named = kindFromWords(p.name);
  if (VASE_WORDS.test(p.name) && named?.shape !== 'lamp') return 'vase';
  if (VASE_WORDS.test(p.notes) && (named === null || named.shape === 'round')) return 'vase';
  return p.category === 'Decor' ? 'decor' : null;
}

/** PLACE-11.2a: the flowers after picking a kind: Medium at first; a colour picked by hand stays. */
export function withKind(now: Flowers | undefined, kind: FlowerKind): Flowers {
  if (!now) return { kind, size: 'medium', hex: FLOWER_COLOURS[kind] };
  return { ...now, kind, hex: now.hex === FLOWER_COLOURS[now.kind] ? FLOWER_COLOURS[kind] : now.hex };
}

/** The vase's opening: its middle, its rim's height, and how far it is across. */
export interface VaseOpening { xMm: number; zMm: number; rimMm: number; acrossMm: number }

type V3 = [number, number, number];
export interface FlowerStem {
  /** Where the stem leaves the vase, just inside the opening. */
  from: V3;
  /** The top of the stem, where its bloom (or topmost leaf, or plume) sits. */
  to: V3;
  /** Which way the bloom looks (a unit direction, always partly up). */
  facing: V3;
  /** Its own turn about that direction, in degrees, so no two look stamped. */
  spinDeg: number;
}
export interface FlowerArrangement {
  stems: FlowerStem[];
  /** How far across one bloom is (for leafy stems, one leaf's length; for pampas, a plume's width). */
  bloomMm: number;
  stemMm: number;
}

/** PLACE-11.3a: height above the rim, as a share of the vase's height. */
const RISE: Record<FlowerSize, number> = { small: 0.5, medium: 0.9, tall: 1.5 };
const MIN_RISE_MM: Record<FlowerSize, number> = { small: 60, medium: 100, tall: 160 };
const MAX_RISE_MM: Record<FlowerSize, number> = { small: 350, medium: 600, tall: 900 };

export function riseMm(size: FlowerSize, vaseHeightMm: number): number {
  return Math.min(MAX_RISE_MM[size], Math.max(MIN_RISE_MM[size], vaseHeightMm * RISE[size]));
}

interface Habit {
  /** Bloom size as a share of the rise, and the sizes it stays between. */
  bloom: number; min: number; max: number;
  fewest: number; most: number;
  /** How far the bunch opens out sideways, as a share of the rise. */
  spread: number;
  /** How much lower the outer stems end than the middle one, as a share of the rise. */
  dome: number;
}
const HABITS: Record<FlowerKind, Habit> = {
  roses: { bloom: 0.38, min: 32, max: 130, fewest: 3, most: 12, spread: 0.52, dome: 0.5 },
  tulips: { bloom: 0.27, min: 26, max: 90, fewest: 3, most: 11, spread: 0.5, dome: 0.34 },
  daisies: { bloom: 0.34, min: 28, max: 105, fewest: 3, most: 13, spread: 0.52, dome: 0.5 },
  leafy: { bloom: 0.27, min: 24, max: 120, fewest: 3, most: 8, spread: 0.55, dome: 0.34 },
  pampas: { bloom: 0.14, min: 16, max: 85, fewest: 3, most: 9, spread: 0.6, dome: 0.3 },
};

/** Stems turn by the golden angle from one to the next, which fills a round bunch evenly. */
const GOLDEN_DEG = 137.508;
const DEG = Math.PI / 180;
/** A steady "random" share from -1 to 1 for stem `i`, the same every time the room is drawn. */
const wobble = (i: number, salt: number) => { const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

/** PLACE-11.3: where every stem goes. The same flowers in the same vase always look the same. */
export function arrangeFlowers(flowers: Pick<Flowers, 'kind' | 'size'>, vaseHeightMm: number, opening: VaseOpening): FlowerArrangement {
  const habit = HABITS[flowers.kind];
  const rise = riseMm(flowers.size, vaseHeightMm);
  const bloomMm = Math.min(habit.max, Math.max(habit.min, rise * habit.bloom));
  const stemMm = Math.min(9, Math.max(3, bloomMm * 0.09));
  // PLACE-11.3a: a narrow neck holds fewer stems.
  const room = opening.acrossMm / (bloomMm * 0.17);
  const count = Math.round(Math.min(habit.most, Math.max(habit.fewest, room)));
  const mouth = Math.max(0, opening.acrossMm / 2 - stemMm) * 0.7;
  // Fewer stems make a slimmer bunch.
  const spread = rise * habit.spread * Math.sqrt(count / habit.most) + mouth * 0.4;
  const stems = Array.from({ length: count }, (_, i): FlowerStem => {
    const out = count === 1 ? 0 : Math.sqrt(i / (count - 1));
    const angle = (i * GOLDEN_DEG + wobble(i, 1) * 14) * DEG;
    const ax = Math.cos(angle), az = Math.sin(angle);
    // The bloom's own top, not its stem's, reaches the asked height, so take half a bloom off.
    const top = (rise - bloomMm * 0.5) * (1 - habit.dome * out * out + (i ? wobble(i, 2) * 0.05 - 0.05 : 0));
    const lean = [ax * out * 0.95, 1.05 - out * 0.35, az * out * 0.95] as const;
    const l = Math.hypot(...lean);
    return {
      from: [opening.xMm + ax * out * mouth, opening.rimMm, opening.zMm + az * out * mouth],
      to: [opening.xMm + ax * out * spread, opening.rimMm + top, opening.zMm + az * out * spread],
      facing: [lean[0] / l, lean[1] / l, lean[2] / l],
      spinDeg: Math.round(wobble(i, 3) * 180),
    };
  });
  return { stems, bloomMm, stemMm };
}
