import { useEffect, useState } from 'react';
import { Button } from '../../ui/components/Button';
import { Dialog } from '../../ui/components/Dialog';
import { homeStrings as t } from './strings';

interface NameDialogProps {
  mode: 'new' | 'rename';
  initialName?: string;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}

/** PROJ-01 / PROJ-02.1: type a name; for a new project, see exactly where it will be saved. */
export function NameDialog({ mode, initialName = '', onCancel, onSubmit }: NameDialogProps) {
  const [name, setName] = useState(initialName);
  const [folder, setFolder] = useState('');

  useEffect(() => {
    if (mode !== 'new') return;
    let current = true;
    void window.plop.projects.previewFolder(name.trim() || t.namePlaceholder).then((f) => { if (current) setFolder(f); });
    return () => { current = false; };
  }, [mode, name]);

  return (
    <Dialog title={mode === 'new' ? t.newTitle : t.renameTitle} onClose={onCancel}>
      <form
        className="dialog__form"
        style={{ display: 'contents' }}
        onSubmit={(e) => { e.preventDefault(); onSubmit(name.trim() || t.namePlaceholder); }}
      >
        <div className="dialog__field">
          <label htmlFor="project-name">{t.nameLabel}</label>
          <input
            id="project-name"
            type="text"
            autoComplete="off"
            placeholder={t.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        </div>
        {mode === 'new' && folder && (
          <div className="dialog__path" data-testid="folder-preview"><span className="label-caps">{t.savedIn}</span> {folder}</div>
        )}
        <div className="dialog__actions">
          <Button variant="quiet" onClick={onCancel}>{t.cancel}</Button>
          <Button type="submit" variant="main">{mode === 'new' ? t.create : t.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}

interface BinDialogProps {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** PROJ-03.1: delete always asks first, and only ever moves to the Recycle Bin. */
export function BinDialog({ name, onCancel, onConfirm }: BinDialogProps) {
  return (
    <Dialog title={t.binTitle(name)} onClose={onCancel}>
      <p>{t.binBody}</p>
      <div className="dialog__actions">
        <Button variant="quiet" data-autofocus onClick={onCancel}>{t.keep}</Button>
        <Button variant="main" onClick={onConfirm}>{t.binConfirm}</Button>
      </div>
    </Dialog>
  );
}
