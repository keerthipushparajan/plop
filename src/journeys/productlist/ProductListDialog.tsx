import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findLink, MAX_FROM_LENGTH, readLink, withLink } from '../../core/product/link';
import { listText, productList, roomsToList, YOUTUBE_LIMIT, type RoomToList } from '../../core/product/productList';
import { PHOTO_ANGLES, type Product } from '../../core/product/schema';
import { Button } from '../../ui/components/Button';
import { Choice } from '../../ui/components/Choice';
import { Dialog } from '../../ui/components/Dialog';
import { Toast, type ToastMessage } from '../../ui/components/Toast';
import { registerPendingSave } from '../pendingSaves';
import { productListStrings as t } from './strings';
import './product-list.css';

interface ProductListDialogProps {
  /** The project's folder. */
  project: string;
  /** Opened inside a room: that room as it is now, which may be newer than on disk. */
  here?: RoomToList;
  /** `linksChanged`: the library now has new links, so a screen that keeps products should read it again. */
  onClose: (linksChanged: boolean) => void;
}

/** A link is saved shortly after the typing stops. */
const SAVE_LINK_MS = 600;
const photoOf = (p: Product) => PHOTO_ANGLES.map((a) => p.photos[a]).find((f) => !!f);

// PROD-06: every product with its link, ready to copy into a video's description.
export function ProductListDialog({ project, here, onClose }: ProductListDialogProps) {
  const [rooms, setRooms] = useState<RoomToList[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState<'room' | 'all'>(here ? 'room' : 'all');
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  /** What is in the link boxes that were typed in, by product. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [unsaved, setUnsaved] = useState<ReadonlySet<string>>(new Set());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

  const opened = useRef(here);
  useEffect(() => {
    let live = true;
    void Promise.all([window.plop.rooms.list(project), window.plop.library.list()]).then(async ([list, all]) => {
      if (!live) return;
      const now = opened.current;
      const used: RoomToList[] = list.map((r) => (r.folder === now?.folder ? now : r));
      setRooms(used);
      setProducts(all);
      const files = [...new Set([...productList(used, all), ...productList(roomsToList(used, null), all)].flatMap((r) => r.rows.flatMap((x) => photoOf(x.product) ?? [])))];
      const got = await window.plop.library.thumbs(files).catch(() => ({}));
      if (live) setThumbs(got);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [project]);

  // PROD-06.4: links waiting to be saved. Leaving the box, copying, closing and Ctrl+S save them at once.
  const waiting = useRef(new Map<string, string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const changed = useRef(false);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const now = [...waiting.current];
    waiting.current.clear();
    for (const [id, link] of now) {
      try {
        const saved = await window.plop.library.setLink(id, link);
        changed.current = true;
        setProducts((list) => list.map((p) => (p.id === id ? saved : p)));
        setUnsaved((was) => { const next = new Set(was); next.delete(id); return next; });
      } catch { setUnsaved((was) => new Set(was).add(id)); }
    }
  }, []);
  useEffect(() => {
    const unregister = registerPendingSave(flush);
    return () => { unregister(); void flush(); };
  }, [flush]);
  const close = useCallback(() => { void flush().then(() => onClose(changed.current)); }, [flush, onClose]);

  const tooLong = (p: Product, link: string) => withLink(p.from, link).length > MAX_FROM_LENGTH;
  const type = (p: Product, text: string) => {
    setTyped((now) => ({ ...now, [p.id]: text }));
    const link = readLink(text);
    clearTimeout(timer.current);
    if (link === null || tooLong(p, link)) waiting.current.delete(p.id);
    else waiting.current.set(p.id, link);
    timer.current = setTimeout(() => void flush(), SAVE_LINK_MS);
  };
  const boxText = (p: Product) => typed[p.id] ?? findLink(p.from) ?? '';
  const linkOf = (p: Product) => (typed[p.id] === undefined ? findLink(p.from) : readLink(typed[p.id]!) || null);
  const problemOf = (p: Product): string | null => {
    const link = readLink(boxText(p));
    if (link === null) return t.notALink;
    if (typed[p.id] !== undefined && link && tooLong(p, link)) return t.tooLong;
    return unsaved.has(p.id) ? t.notSaved : null;
  };

  const shown = useMemo(() => productList(roomsToList(rooms ?? [], scope === 'all' ? null : here?.folder ?? null), products), [rooms, products, scope, here?.folder]);
  const text = listText(shown, leftOut, linkOf);
  const without = new Set(shown.flatMap((r) => r.rows.filter((x) => !leftOut.has(x.key) && !linkOf(x.product)).map((x) => x.product.id))).size;
  const over = text.length > YOUTUBE_LIMIT;

  const copy = async () => {
    void flush();
    try { await window.plop.copyText(text); setToast({ id: Date.now(), text: t.copied }); } catch { setToast({ id: Date.now(), text: t.copyFailed }); }
  };
  const tick = (key: string) => setLeftOut((now) => { const next = new Set(now); if (!next.delete(key)) next.add(key); return next; });

  return (
    <>
      <Dialog title={t.title} onClose={close} wide={here ? <Choice label={t.which} value={scope} options={[{ value: 'room', label: t.thisRoom }, { value: 'all', label: t.wholeProject }]} onChange={setScope} /> : null}>
        {failed ? <p role="alert">{t.loadFailed}</p> : rooms && (
          <div className="product-list__cols">
            <div className="product-list__col">
              <h3 role="status">{text ? t.needLinks(without) : shown.length ? t.nothingTicked : t.nothingHere}</h3>
              <div className="product-list__rows" data-testid="product-list-rows">
                {shown.map((room) => (
                  <section key={room.folder} aria-label={room.name}>
                    {scope === 'all' && <h4 className="product-list__room">{room.name}</h4>}
                    {room.rows.map(({ key, product: p, count }) => {
                      const file = photoOf(p), thumb = file ? thumbs[file] : null;
                      const problem = problemOf(p), out = leftOut.has(key);
                      return (
                        <div key={key} className={`product-list__row${out ? ' is-out' : ''}`}>
                          <input type="checkbox" checked={!out} onChange={() => tick(key)} aria-label={t.include(p.name)} />
                          <span className="product-list__thumb" style={thumb ? { backgroundImage: `url("${thumb}")` } : undefined} aria-hidden="true" />
                          <span className="product-list__name">{p.name}{count > 1 && <small> x{count}</small>}</span>
                          <span className="product-list__link">
                            <input className="field__input" value={boxText(p)} placeholder={t.paste} aria-label={t.linkFor(p.name)} aria-invalid={!!problem} spellCheck={false} autoComplete="off"
                              onChange={(e) => type(p, e.target.value)} onBlur={() => void flush()} />
                            {problem ? <span className="field__problem" role="alert">{problem}</span> : !out && !linkOf(p) && <span className="field__problem">{t.noLink}</span>}
                          </span>
                        </div>
                      );
                    })}
                  </section>
                ))}
              </div>
            </div>
            <div className="product-list__col">
              <h3 id="product-list-text">{t.willPaste}</h3>
              <pre className="product-list__text" tabIndex={0} aria-labelledby="product-list-text" data-testid="product-list-text">{text}</pre>
            </div>
          </div>
        )}
        <div className="product-list__foot">
          <span className={over ? 'is-over' : undefined}>{text && (over ? t.tooMuch : t.length)(text.length.toLocaleString('en'))}</span>
          <Button onClick={close}>{t.close}</Button>
          <Button variant="main" disabled={!text} onClick={() => void copy()}>{t.copy}</Button>
        </div>
      </Dialog>
      {toast && <Toast message={toast} onDismiss={dismiss} timeoutMs={2500} />}
    </>
  );
}
