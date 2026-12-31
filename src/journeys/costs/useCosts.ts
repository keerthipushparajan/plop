import { useCallback, useMemo } from 'react';
import { budgetIn, budgetUse, roomCosts, type BudgetUse, type CostContext, type RoomCosts } from '../../core/costs/costs';
import type { Product } from '../../core/product/schema';
import type { ProjectCosts, ProjectSummary } from '../../core/project';
import { favouriteRoom, openOption } from '../../core/room/options';
import type { RoomFile } from '../../core/room/schema';
import { saveSoon } from '../lateSaves';

export interface ProjectRoom { folder: string; room: RoomFile }

/** Every room of a project as it is saved, in order. A room that can't be read is left out. */
export async function loadRooms(project: string): Promise<ProjectRoom[]> {
  const list = await window.plop.rooms.list(project);
  const rooms = await Promise.all(list.map(({ folder }) => window.plop.rooms.load(project, folder).then((room) => ({ folder, room }), () => null)));
  return rooms.filter((r): r is ProjectRoom => r !== null);
}

export interface CountedRoom extends ProjectRoom { costs: RoomCosts }
export interface Costs {
  /** Each room as it counts in the project: its favourite option (OPT-01.5). */
  counted: CountedRoom[];
  /** The room on screen with the option that is open, and what each of its options costs. */
  open: RoomCosts | null;
  options: ReadonlyMap<string, RoomCosts>;
  projectMinor: number;
  noPrice: number;
  noRate: number;
  budget: BudgetUse | null;
}

/** COST-05: the costs of the whole project, with the room on screen as it is right now. */
export function useCosts(project: ProjectSummary, products: ReadonlyMap<string, Product>, rooms: readonly ProjectRoom[], here: ProjectRoom | null): Costs {
  const { currency, rates, paintPrices, budget } = project;
  const context: CostContext = useMemo(() => ({ products, currency, rates, paintPrices }), [products, currency, rates, paintPrices]);
  const hereFolder = here?.folder;
  const others = useMemo(() => new Map(rooms.filter((r) => r.folder !== hereFolder).map((r) => { const room = favouriteRoom(r.room); return [r.folder, { folder: r.folder, room, costs: roomCosts(room, context) }]; })), [rooms, hereFolder, context]);
  const hereRoom = here?.room;
  const options = useMemo(() => new Map(hereRoom?.options.list.map((o) => [o.id, roomCosts(openOption(hereRoom, o.id), context)]) ?? []), [hereRoom, context]);
  return useMemo(() => {
    const mine = hereFolder && hereRoom ? { folder: hereFolder, room: favouriteRoom(hereRoom), costs: options.get(hereRoom.options.favouriteId)! } : null;
    const listed = rooms.map((r) => (mine && r.folder === mine.folder ? mine : others.get(r.folder)!));
    const counted = mine && !listed.includes(mine) ? [mine, ...listed] : listed;
    const add = (of: (c: RoomCosts) => number) => counted.reduce((n, r) => n + of(r.costs), 0);
    const projectMinor = add((c) => c.totalMinor);
    const limit = budgetIn(budget, currency, rates);
    return { counted, open: hereRoom ? options.get(hereRoom.options.openId)! : null, options, projectMinor, noPrice: add((c) => c.noPrice), noRate: add((c) => c.noRate), budget: limit && budgetUse(projectMinor, limit.minor) };
  }, [rooms, others, options, hereFolder, hereRoom, budget, currency, rates]);
}

/** COST-01.5 / COST-02.1: changes the budget or a paint price; the screen follows at once, the file when typing pauses. */
export function useProjectCosts(project: ProjectSummary, onChange: (project: ProjectSummary) => void, onFailed: () => void) {
  return useCallback((change: Partial<ProjectCosts>) => {
    const next = { ...project, ...change };
    onChange(next);
    saveSoon(`costs ${project.folder}`, () => window.plop.projects.setCosts(project.folder, { budget: next.budget, paintPrices: next.paintPrices }).then(() => undefined, onFailed));
  }, [project, onChange, onFailed]);
}
