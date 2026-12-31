import type { DeckStep } from '../../../core/deck/steps';
import type { PlacedProduct, RoomFile } from '../../../core/room/schema';
import { storyPlanSvg, type PlanThing } from '../../../plan2d/storyPlan';

// DECK-01.5: the floor plan and the wordmark as pictures for the slides.

export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function stepPlan(room: Pick<RoomFile, 'shape' | 'openings'>, step: DeckStep, thing: (p: PlacedProduct) => PlanThing) {
  const was = step.moved ? step.before.products.find((p) => p.id === step.moved) : undefined;
  const painted = Object.values(step.after.paint.walls)[0]?.hex;
  const { svg, width, height } = storyPlanSvg({ shape: room.shape, openings: room.openings, things: step.after.products.filter((p) => !p.hidden).map(thing), fresh: step.fresh, was: was ? thing(was) : null },
    { floor: token('--canvas'), wall: painted ?? token('--ink'), line: token('--ink'), faint: token('--edge'), mark: token('--tomato'), paper: token('--paper') });
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width, height };
}

const PLAN_PX = 1200;
const pngOf = async (c: HTMLCanvasElement) => {
  const blob = await new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: c.width, height: c.height };
};
export async function planPng(plan: { url: string; width: number; height: number }) {
  const img = new Image();
  img.src = plan.url;
  await img.decode();
  const c = document.createElement('canvas'), k = PLAN_PX / Math.max(plan.width, plan.height);
  c.width = Math.round(plan.width * k); c.height = Math.round(plan.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return pngOf(c);
}

export async function wordmarkPng() {
  const px = 200, font = `${px}px ${token('--font-wordmark')}`, c = document.createElement('canvas'), g = c.getContext('2d')!;
  await document.fonts.load(font, 'plop.');
  g.font = font;
  const letters = g.measureText('plop').width, all = g.measureText('plop.');
  c.width = Math.ceil(all.width + px * 0.1); c.height = Math.ceil(px * 1.25);
  g.font = font;
  g.textBaseline = 'alphabetic';
  g.fillStyle = token('--tomato'); g.fillText('plop', px * 0.05, px * 0.9);
  g.fillStyle = token('--cobalt'); g.fillText('.', px * 0.05 + letters, px * 0.9);
  return pngOf(c);
}
