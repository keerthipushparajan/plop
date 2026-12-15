import { Button } from '../../../ui/components/Button';
import { Dialog } from '../../../ui/components/Dialog';
import { roomProductStrings as pt } from './strings';

/** PLACE-09.2: removing something that has things on it asks what happens to them. */
export function RemoveStackDialog({ name, count, onCancel, onChoose }: { name: string; count: number; onCancel: () => void; onChoose: (all: boolean) => void }) {
  return (
    <Dialog title={pt.removeStackTitle(name, count)} onClose={onCancel}>
      <p>{pt.removeStackBody}</p>
      <div className="dialog__actions">
        <Button variant="quiet" data-autofocus onClick={() => onChoose(false)}>{pt.removeStackKeep}</Button>
        <Button variant="main" onClick={() => onChoose(true)}>{pt.removeStackAll}</Button>
      </div>
    </Dialog>
  );
}
