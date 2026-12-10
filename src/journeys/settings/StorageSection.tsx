import { useCallback, useEffect, useState } from 'react';
import { formatBytes } from '../../core/storage';
import { Button } from '../../ui/components/Button';
import { settingsStrings as t } from './strings';

type Report = Awaited<ReturnType<typeof window.plop.storage.report>>;

/** APP-09.4: how much space plop. uses, and a one-click "Clear cache". */
export function StorageSection() {
  const [report, setReport] = useState<Report | null>(null);
  const [cleared, setCleared] = useState(false);
  const refresh = useCallback(() => void window.plop.storage.report().then(setReport), []);
  useEffect(refresh, [refresh]);

  const rows: [keyof Report, string][] = [['photos', t.photos], ['design', t.design], ['backups', t.backups], ['deliverables', t.deliverables], ['cache', t.cache]];
  return (
    <section className="settings__group" aria-labelledby="s-storage">
      <h2 id="s-storage"><span className="settings__num">06</span>{t.storage}</h2>
      <span className="field__hint">{t.storageHint}</span>
      <dl className="storage" data-testid="storage">
        {rows.map(([key, label]) => (
          <div key={key} className="storage__row">
            <dt>{label}</dt>
            <dd>{report ? formatBytes(report[key]) : '…'}</dd>
          </div>
        ))}
      </dl>
      <div className="settings__row">
        <Button onClick={() => void window.plop.storage.clearCache().then(() => { setCleared(true); refresh(); })}>{t.clearCache}</Button>
        <span className="field__hint" role="status">{cleared ? t.cleared : t.cacheHint}</span>
      </div>
    </section>
  );
}
