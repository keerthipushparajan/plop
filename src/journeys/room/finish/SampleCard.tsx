import { Icon } from '../../../ui/components/Icon';
import { finishStrings as t } from './strings';
import './finish.css';

/** One tile, wallpaper, wood or fabric from the library, to pick. */
export function SampleCard({ name, note, thumb, chosen, onPick }: { name: string; note?: string; thumb: string | null | undefined; chosen: boolean; onPick: () => void }) {
  return (
    <button type="button" className="finish__mat" aria-pressed={chosen} onClick={onPick}>
      <span className="finish__swatch" style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined} aria-hidden="true" />
      {name}{note && <small>{note}</small>}
    </button>
  );
}

/** FIN-03.5: Add your own, last among the samples. */
export function AddOwnCard({ note, onAdd }: { note: string; onAdd: () => void }) {
  return <button type="button" className="finish__mat finish__mat--add" onClick={onAdd}><Icon name="plus" />{t.addOwn}<small>{note}</small></button>;
}
