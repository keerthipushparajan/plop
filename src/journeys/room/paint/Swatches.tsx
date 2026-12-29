import { useCallback, useEffect, useState } from 'react';
import type { FavouritePaint } from '../../../core/product/schema';
import { READY_COLOURS } from '../../../core/room/readyColours';
import { paintStrings as t } from './strings';
import './paint.css';

/** FIN-01.2: the colours saved across all projects. */
export function useSavedColours() {
  const [saved, setSaved] = useState<FavouritePaint[]>([]);
  useEffect(() => { void window.plop.library.paintFavourites().then(setSaved).catch(() => undefined); }, []);
  const save = useCallback(async (f: FavouritePaint) => setSaved(await window.plop.library.addPaintFavourite(f)), []);
  const forget = useCallback(async (f: FavouritePaint) => setSaved(await window.plop.library.removePaintFavourite(f.hex)), []);
  return { saved, save, forget };
}

/** The name a ready-made or saved colour goes by, or nothing. */
export const colourName = (hex: string, saved: readonly FavouritePaint[]) => [...saved, ...READY_COLOURS].find((c) => c.hex === hex)?.name ?? '';

interface SwatchesProps {
  saved: readonly FavouritePaint[];
  chosen: string | null;
  onPick: (hex: string, name: string) => void;
  onForget?: (f: FavouritePaint) => void;
}

/** FIN-01.6: twelve ready-made colours, then FIN-01.2: the ones you saved. */
export function Swatches({ saved, chosen, onPick, onForget }: SwatchesProps) {
  return (
    <>
      <div className="paint__swatches" role="group" aria-label={t.ready}>
        {READY_COLOURS.map((c) => (
          <button key={c.hex} type="button" className="paint__swatch" style={{ background: c.hex }} aria-label={c.name} title={c.name} aria-pressed={chosen === c.hex} onClick={() => onPick(c.hex, c.name)} />
        ))}
      </div>
      {saved.length > 0 && (
        <>
          <div className="paint__label">{t.savedColours}</div>
          <div className="paint__swatches" role="group" aria-label={t.savedColours}>
            {saved.map((f) => {
              const what = f.name || f.hex;
              return (
                <button key={f.hex} type="button" className="paint__swatch" style={{ background: f.hex }} aria-label={t.useSaved(what)} title={onForget ? t.savedTitle(what) : what} aria-pressed={chosen === f.hex}
                  onClick={() => onPick(f.hex, f.name)} onContextMenu={(e) => { if (onForget) { e.preventDefault(); onForget(f); } }} />
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
