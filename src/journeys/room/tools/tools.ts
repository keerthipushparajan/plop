import type { SampleKind } from '../../../core/product/schema';
import type { SurfaceTarget } from '../../../core/room/onSurface';
import type { Opening } from '../../../core/room/schema';
import type { PlanSelection } from '../../../plan2d/PlanView';

// VIEW-06: the tools in the row across the top of a room, and which one a click opens.

export type SurfaceTool = 'paint' | 'wallpaper' | 'tiles';
export type Tool = SurfaceTool | 'curtains' | 'lights' | 'doors' | 'photos';

export const isSurfaceTool = (tool: Tool | null): tool is SurfaceTool => tool === 'paint' || tool === 'wallpaper' || tool === 'tiles';
export const isSurface = (s: PlanSelection): s is SurfaceTarget => s?.kind === 'wall' || s?.kind === 'walls' || s?.kind === 'floor' || s?.kind === 'ceiling';

/** FIN-03.7: wallpaper doesn't go on floors, and tiles don't go on ceilings. */
export const takes = (tool: SurfaceTool, target: SurfaceTarget) => !(tool === 'wallpaper' && target.kind === 'floor') && !(tool === 'tiles' && target.kind === 'ceiling');

/** The tool that lays a sample of this kind. */
export const toolOf = (kind: SampleKind | undefined): SurfaceTool | null => (kind === 'wallpaper' ? 'wallpaper' : kind === 'tile' || kind === 'wood' ? 'tiles' : null);

/** VIEW-06.2: a click on a surface keeps the tool in use; otherwise it opens the one for what's on it. */
export function toolForSurface(now: Tool | null, target: SurfaceTarget, covering: SampleKind | undefined): SurfaceTool {
  if (!isSurfaceTool(now)) return toolOf(covering) ?? 'paint';
  if (takes(now, target)) return now;
  return now === 'wallpaper' ? 'tiles' : 'wallpaper';
}

/** VIEW-06.3 / 06.4: a click on anything else. Null shows the thing's own details. */
export function toolForThing(now: Tool | null, thing: 'opening' | 'fixed' | 'socket' | 'product', opening?: Opening['kind']): Tool | null {
  if (thing === 'product') return null;
  if (now === 'doors') return 'doors';
  if (thing !== 'opening') return null;
  return now === 'curtains' || opening === 'window' ? 'curtains' : null;
}
