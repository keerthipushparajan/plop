import { buildBvh, type Bvh } from '../../core/reveal/bvh';
import { blendIntoPhoto, type Layers, type Pixels } from '../../core/photo/blend';
import type { Frame } from '../../core/photo/frame';
import { average, develop, forPhoto, meter, smooth } from '../../core/reveal/develop';
import type { RevealScene } from '../../core/reveal/scene';
import { makeTracer, newTally, type Tally } from '../../core/reveal/trace';

// REND-02.2: the reveal's hard work happens here, in the background, so plop. never freezes.

export type ToWorker =
  | { do: 'open'; scene: RevealScene; bvh: Bvh | null }
  | { do: 'rows'; id: number; w: number; h: number; y0: number; y1: number; first: number; samples: number }
  | { do: 'develop'; tally: Tally; w: number; h: number; samples: number; mood: number; background: [number, number, number]; outside: [number, number, number]; tidy: boolean }
  | { do: 'blend'; photo: Pixels; layers: Layers; frame: Frame | null };
export type FromWorker =
  | { did: 'open'; bvh: Bvh | null }
  | { did: 'rows'; id: number; tally: Tally }
  | { did: 'develop'; picture: Uint8ClampedArray; fresh: Float32Array; light: Float32Array }
  | { did: 'blend'; picture: Uint8ClampedArray };

const scope = self as unknown as { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage: (m: FromWorker, transfer?: Transferable[]) => void };
let tracer: ReturnType<typeof makeTracer> | null = null;

scope.onmessage = ({ data: m }) => {
  if (m.do === 'open') {
    const made = m.bvh ?? buildBvh(m.scene.positions);
    tracer = makeTracer(m.scene, made);
    scope.postMessage({ did: 'open', bvh: m.bvh ? null : made });
  } else if (m.do === 'rows') {
    const tally = newTally(m.w * (m.y1 - m.y0));
    tracer!.rows(m.w, m.h, m.y0, m.y1, m.first, m.samples, tally);
    scope.postMessage({ did: 'rows', id: m.id, tally }, Object.values(tally).map((a: Float32Array) => a.buffer));
  } else if (m.do === 'blend') {
    const picture = blendIntoPhoto(m.photo, m.layers, m.frame);
    scope.postMessage({ did: 'blend', picture }, [picture.buffer]);
  } else {
    const t = average(m.tally, m.samples);
    if (m.tidy) {
      const solid = t.cover.map((c, i) => (c - t.glass[i]! > 0.02 ? c - t.glass[i]! : 0));
      smooth(t.light, m.w, m.h, t.normal, t.depth, solid, t.square, 5);
      smooth(t.shine, m.w, m.h, t.normal, t.depth, solid, null, 3, 2);
    }
    const picture = develop(t, m.w, m.h, m.background, m.outside, meter(t.light, t.cover, t.glass, m.mood));
    const { fresh, light } = forPhoto(t);
    scope.postMessage({ did: 'develop', picture, fresh, light }, [picture.buffer, fresh.buffer, light.buffer]);
  }
};
