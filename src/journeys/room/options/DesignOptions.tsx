import { useEffect, useRef, useState } from 'react';
import type { RoomCosts } from '../../../core/costs/costs';
import type { Command } from '../../../core/history';
import { formatMoney } from '../../../core/money';
import { addOption, MAX_OPTION_NAME, nextOptionName, openOption, optionOf, removeOption, renameOption, setFavourite } from '../../../core/room/options';
import type { RoomFile } from '../../../core/room/schema';
import { Button } from '../../../ui/components/Button';
import { Icon } from '../../../ui/components/Icon';
import { optionStrings as t } from './strings';
import './options.css';

interface DesignOptionsProps {
  room: RoomFile;
  costs: ReadonlyMap<string, RoomCosts>;
  currency: string;
  doCommand: (command: Command<RoomFile>) => void;
  say: (text: string) => void;
  /** Says one has gone, with Undo; `label` is the step Undo takes back. */
  onRemoved: (text: string, label: string) => void;
  onCompare: () => void;
}

/** OPT-01: versions of this room, at the top of the list of what's in it. */
export function DesignOptions({ room, costs, currency, doCommand, say, onRemoved, onCompare }: DesignOptionsProps) {
  const { list, openId, favouriteId } = room.options;
  const [naming, setNaming] = useState<string | null>(null);
  const open = optionOf(room, openId)!;
  const several = list.length > 1;

  const another = () => {
    const id = crypto.randomUUID(), name = nextOptionName(room);
    doCommand({ label: t.addLabel(name), apply: (r) => addOption(r, id, name) });
    setNaming(id);
    say(t.copied(open.name));
  };
  const keepName = (id: string, typed: string) => {
    setNaming(null);
    const name = typed.trim();
    if (name && name !== optionOf(room, id)?.name) doCommand({ label: t.renameLabel(name), apply: (r) => renameOption(r, id, name) });
  };
  const favourite = (id: string, name: string) => {
    if (id === favouriteId) return;
    doCommand({ label: t.favouriteLabel(name), apply: (r) => setFavourite(r, id) });
    say(t.nowFavourite(name));
  };
  const remove = () => {
    const label = t.removeLabel(open.name);
    doCommand({ label, apply: (r) => removeOption(r, open.id) });
    onRemoved(t.gone(open.name), label);
  };

  return (
    <div role="group" aria-label={t.title} className="design-options" data-testid="design-options">
      <h3 className="label-caps">{t.title}</h3>
      {list.map((o) => (naming === o.id ? <NameBox key={o.id} name={o.name} onKeep={(name) => keepName(o.id, name)} /> : (
        <div key={o.id} className="design-options__one" data-open={o.id === openId || undefined}>
          <button type="button" className="design-options__open" aria-pressed={o.id === openId} onClick={() => { if (o.id !== openId) doCommand({ label: t.openLabel(o.name), apply: (r) => openOption(r, o.id) }); }}>
            <b>{o.name}</b><span className="money">{formatMoney({ minor: costs.get(o.id)?.totalMinor ?? 0, currency })}</span>
            {several && o.id === favouriteId && <small>{t.favourite}</small>}
          </button>
          {several && <button type="button" className="design-options__star" aria-pressed={o.id === favouriteId} title={o.id === favouriteId ? t.isFavourite(o.name) : t.makeFavourite(o.name)}
            aria-label={t.makeFavourite(o.name)} onClick={() => favourite(o.id, o.name)}><Icon name="star" /></button>}
        </div>
      )))}
      <Button compact onClick={another}>{t.another}</Button>
      {several && <Button compact onClick={onCompare}>{t.compare}</Button>}
      <div className="design-options__two">
        <Button compact onClick={() => setNaming(openId)}>{t.rename}</Button>
        {several && <Button compact onClick={remove}>{t.remove}</Button>}
      </div>
    </div>
  );
}

/** OPT-01.3: the name, typed in place. Enter, Escape or clicking elsewhere keeps what is there. */
function NameBox({ name, onKeep }: { name: string; onKeep: (name: string) => void }) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); box.current?.select(); }, []);
  return (
    <input ref={box} className="field__input design-options__name" aria-label={t.nameIt} defaultValue={name} maxLength={MAX_OPTION_NAME}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); } }}
      onBlur={(e) => onKeep(e.currentTarget.value)} />
  );
}
