import { useEffect, useState } from 'react';
import type { ProjectSummary } from '../../core/project';
import type { ToastMessage } from '../../ui/components/Toast';
import { useLibrary } from '../room/products/useLibrary';
import { CostSheet } from './CostSheet';
import { loadRooms, useCosts, type ProjectRoom } from './useCosts';

/** COST-01.1: the cost sheet from the Project screen: every room, read when it opens. */
export function ProjectCostSheet({ project, onProject, onToast, onClose }: { project: ProjectSummary; onProject: (p: ProjectSummary) => void; onToast: (t: ToastMessage) => void; onClose: () => void }) {
  const library = useLibrary(project.currency, project.rates);
  const [rooms, setRooms] = useState<ProjectRoom[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadRooms(project.folder).then((list) => { if (alive) setRooms(list); }, () => { if (alive) setRooms([]); });
    return () => { alive = false; };
  }, [project.folder]);
  const costs = useCosts(project, library.raw, rooms ?? [], null);
  // Until the prices are read too, everything would say "no price yet".
  if (!rooms || !library.ready) return null;
  return <CostSheet project={project} onProject={onProject} costs={costs} here={null} thumbs={library.thumbs} onPrice={library.setPrice} onToast={onToast} onClose={onClose} />;
}
