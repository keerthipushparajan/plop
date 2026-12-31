import type { ReactNode } from 'react';
import { Button } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { Wordmark } from '../../ui/components/Wordmark';
import { roomStrings as t } from './strings';
import { toolStrings } from './tools/strings';

interface RoomBarProps {
  projectName: string;
  roomName: string;
  /** COST-05: what it costs so far, which opens the cost sheet. */
  total: ReactNode;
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
export function RoomBar({ projectName, roomName, total, undoLabel, redoLabel, onUndo, onRedo, onHome, onProject, onLibrary, onSettings }: RoomBarProps) {
  return (
    <header className="room-bar">
      <Wordmark size="small" />
      <nav className="room-bar__where" aria-label={toolStrings.bar}>
        <Button compact icon={<Icon name="home" />} onClick={onHome}>{toolStrings.home}</Button>
        <Button compact className="room-bar__project" icon={<Icon name="back" />} title={projectName} onClick={onProject}>{toolStrings.allRooms}</Button>
        <h1 className="room-bar__room" title={roomName}>{roomName}</h1>
      </nav>
      {total}
      <Button compact icon={<Icon name="undo" />} title={t.undoWhat(undoLabel)} disabled={!undoLabel} onClick={onUndo}>{t.undo}</Button>
      <Button compact icon={<Icon name="redo" />} title={t.redoWhat(redoLabel)} disabled={!redoLabel} onClick={onRedo}>{t.redo}</Button>
      <Button compact icon={<Icon name="library" />} onClick={onLibrary}>{toolStrings.library}</Button>
      <Button compact icon={<Icon name="settings" />} onClick={onSettings}>{toolStrings.settings}</Button>
    </header>
  );
}
