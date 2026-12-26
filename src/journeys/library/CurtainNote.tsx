import { Button } from '../../ui/components/Button';
import { curtainNoteStrings as t } from './strings';
import '../room/products/browse.css';

// FIN-09.14 / 09.15: curtains aren't products. Wherever one turns up as a product (its name while
// adding it, or an older one in a room), this says how curtains work and starts a fabric sample.
export function CurtainNote({ old, onFabric }: { old: boolean; onFabric: () => void }) {
  return (
    <div className="curtain-note" role="note" data-testid="curtain-note">
      <p>{old ? t.old : t.fresh}</p>
      <Button onClick={onFabric}>{t.button}</Button>
    </div>
  );
}
