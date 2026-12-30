import { Button } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { Wordmark } from '../../ui/components/Wordmark';
import { formatMoney } from '../../core/money';
import { roomProductStrings as pt } from './products/strings';
import { roomStrings as t } from './strings';
import { toolStrings } from './tools/strings';

interface RoomBarProps {
  projectName: string;
  roomName: string;
  currency: string;
  totals: { room: number; project: number; other: number };
  /** What Undo and Redo would do, or null when there is nothing to. */
  undoLabel: string | null;
  redoLabel: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onHome: () => void;
  onProject: () => void;
  onLibrary: () => void;
  onSettings: () => void;
}

// APP-11: the bar at the top of a room, with every way out of it as a named button.
export function RoomBar({ projectName, roomName, currency, totals, undoLabel, redoLabel, onUndo, onRedo, onHome, onProject, onLibrary, onSettings }: RoomBarProps) {
  return (
    <header className="room-bar">
      <Wordmark size="small" />
      <nav className="room-bar__where" aria-label={toolStrings.bar}>
        <Button compact icon={<Icon name="home" />} onClick={onHome}>{toolStrings.home}</Button>
        <Button compact className="room-bar__project" icon={<Icon name="back" />} title={projectName} onClick={onProject}>{toolStrings.allRooms}</Button>
        <h1 className="room-bar__room" title={roomName}>{roomName}</h1>
      </nav>
      <div className="running-total" aria-label={pt.total} data-testid="running-total" title={totals.other ? pt.otherCurrency(totals.other) : undefined}>
        <span>{pt.room} <b>{formatMoney({ minor: totals.room, currency })}</b></span>
        <span className="running-total__project">{pt.project} <b>{formatMoney({ minor: totals.project, currency })}</b></span>
        {totals.other > 0 && <span className="running-total__other" aria-label={pt.notCounted(totals.other)}><span className="running-total__words">{pt.notCounted(totals.other)}</span><span className="running-total__short">+{totals.other}</span></span>}
      </div>
      <Button compact icon={<Icon name="undo" />} title={t.undoWhat(undoLabel)} disabled={!undoLabel} onClick={onUndo}>{t.undo}</Button>
      <Button compact icon={<Icon name="redo" />} title={t.redoWhat(redoLabel)} disabled={!redoLabel} onClick={onRedo}>{t.redo}</Button>
      <Button compact icon={<Icon name="library" />} onClick={onLibrary}>{toolStrings.library}</Button>
      <Button compact icon={<Icon name="settings" />} onClick={onSettings}>{toolStrings.settings}</Button>
    </header>
  );
}
