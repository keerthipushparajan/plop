import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { pieceAt } from '../../core/product/pieces';
import { TIDY_ANGLES, type Cutouts, type TidyAngle } from '../../core/product/schema';
import { applyStep, roundShare, setPiece, type TidyStep, type TidySteps } from '../../core/product/tidy';
import { Button } from '../../ui/components/Button';
import { CartoonPreview, type PreviewProduct } from '../../view3d/CartoonPreview';
import { keepAfter, photoPieces, type PhotoPieces } from '../../view3d/photoPieces';
import { ANGLE_NAMES, tidyStrings as t } from './strings';
import { drawCutout, drawTidyPhoto } from './tidyDrawing';
import './tidy.css';

// PROD-02.9 / 02.10: Tidy the cut-out, as in the mockup Keerthi approved on 14 December 2026.
// The photo is split into pieces; kept pieces are bright, left-out ones faded and striped.
// Every click, drag or box becomes one step (PROD-02.9.6), saved with the product as text.
// Points are shares of the photo's width and height, from its top left.

interface TidyCutoutProps {
  /** Large previews of the photos that shape the cartoon. */
  photos: Partial<Record<TidyAngle, string>>;
  cutouts: Cutouts;
  /** The product as the cartoon preview draws it (its cut-outs come from here). */
  product: PreviewProduct;
  onUse: (cutouts: Cutouts) => void;
  onBack: () => void;
}

/** The cartoon preview waits this long after the last click, so clicking fast stays quick. */
const PREVIEW_PAUSE_MS = 250;
const NO_STEPS: TidySteps = [];

type Drag = { flip: 'keep' | 'out'; at: [number, number][]; last: number } | { box: [number, number, number, number] };

export function TidyCutout({ photos, cutouts, product, onUse, onBack }: TidyCutoutProps) {
  const angles = TIDY_ANGLES.filter((a) => photos[a]);
  const [angle, setAngle] = useState<TidyAngle>(angles[0] ?? 'front');
  const [steps, setSteps] = useState<Cutouts>(cutouts);
  const [history, setHistory] = useState<Cutouts[]>([]);
  const [big, setBig] = useState(true);
  const [boxMode, setBoxMode] = useState(false);
  const [base, setBase] = useState<PhotoPieces | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(0);
  const keep = useRef<Uint8Array | null>(null);
  const drag = useRef<Drag | null>(null);
  const hover = useRef(-1);
  const photo = useRef<HTMLCanvasElement>(null);
  const cut = useRef<HTMLCanvasElement>(null);
  const url = photos[angle];
  const current = steps[angle] ?? NO_STEPS;

  // Split the photo once (shared with the cartoon), then replay its steps.
  useEffect(() => {
    let live = true;
    setBase(null); setFailed(false);
    if (!url) return;
    photoPieces(url).then((b) => { if (live) setBase(b); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [url]);

  const redraw = useCallback(() => {
    if (!base || !keep.current || !photo.current) return;
    drawTidyPhoto(photo.current, base, keep.current, hover.current, big, drag.current && 'box' in drag.current ? drag.current.box : null);
  }, [base, big]);

  // Replays the saved steps whenever the photo or the steps change from outside a drag (undo, start again).
  const replayed = useMemo(() => (base ? keepAfter(base, current) : null), [base, current]);
  useEffect(() => { keep.current = replayed ? replayed.slice() : null; redraw(); setDrawn((n) => n + 1); }, [replayed, redraw]);
  useEffect(() => { if (base && keep.current && cut.current) drawCutout(cut.current, base, keep.current); }, [base, drawn]);

  const commit = (step: TidyStep) => {
    setHistory((h) => [...h, steps]);
    setSteps((s) => ({ ...s, [angle]: [...(s[angle] ?? []), step] }));
  };
  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      setSteps(h[h.length - 1]!);
      return h.slice(0, -1);
    });
  }, []);
  const startAgain = () => {
    if (!current.length) return;
    setHistory((h) => [...h, steps]);
    setSteps((s) => { const next = { ...s }; delete next[angle]; return next; });
  };

  // PROD-02.9.5: Ctrl+Z (Cmd+Z on a Mac) steps back too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo]);

  // The cartoon waits for a pause in the clicking.
  const [previewSteps, setPreviewSteps] = useState(steps);
  useEffect(() => { const id = setTimeout(() => setPreviewSteps(steps), PREVIEW_PAUSE_MS); return () => clearTimeout(id); }, [steps]);
  const preview = useMemo<PreviewProduct>(() => ({ ...product, cutouts: previewSteps }), [product, previewSteps]);

  const at = (e: ReactPointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [roundShare((e.clientX - r.left) / r.width), roundShare((e.clientY - r.top) / r.height)];
  };
  const shownPiece = (p: number) => (big && base ? base.pieces.group[p]! : p);

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!base || !keep.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const [u, v] = at(e);
    if (boxMode) { drag.current = { box: [u, v, u, v] }; return; }
    const piece = pieceAt(base.pieces, u, v);
    // PROD-02.9.2: the first piece decides: kept pieces are left out, left-out ones kept.
    const flip = keep.current[piece] ? 'out' : 'keep';
    drag.current = { flip, at: [[u, v]], last: shownPiece(piece) };
    setPiece(keep.current, base.pieces, piece, big, flip === 'keep' ? 1 : 0);
    redraw();
  };
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!base || !keep.current) return;
    const [u, v] = at(e);
    const d = drag.current;
    if (d && 'box' in d) { d.box[2] = u; d.box[3] = v; redraw(); return; }
    const piece = pieceAt(base.pieces, u, v), shown = shownPiece(piece);
    if (d && shown !== d.last) {
      d.last = shown;
      d.at.push([u, v]);
      setPiece(keep.current, base.pieces, piece, big, d.flip === 'keep' ? 1 : 0);
    }
    if (!boxMode && shown !== hover.current) hover.current = shown;
    redraw();
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !base || !keep.current) return;
    if ('box' in d) {
      setBoxMode(false);
      const [a, b, c, e] = d.box;
      const step: TidyStep = { box: [Math.min(a, c), Math.min(b, e), Math.max(a, c), Math.max(b, e)] };
      // A slip of the mouse (a tiny box) changes nothing and isn't saved.
      if (applyStep(base.px, base.pieces, keep.current, step) === keep.current) { redraw(); return; }
      commit(step);
      return;
    }
    commit({ flip: d.flip, pieces: big ? 'big' : 'small', at: d.at });
  };
  const leave = () => { if (!drag.current) { hover.current = -1; redraw(); } };

  return (
    <div className="tidy" data-testid="tidy-cutout">
      <div className="tidy__shots">
        <span className="label-caps">{t.photos}</span>
        {angles.map((a) => (
          <button key={a} type="button" aria-current={a === angle} aria-label={t.photoName(ANGLE_NAMES[a])} onClick={() => { setAngle(a); hover.current = -1; }}>
            <img src={photos[a]} alt="" />
          </button>
        ))}
      </div>
      <div className="tidy__main">
        <h2>{t.title}</h2>
        <p className="add-room__lede">{t.lede}</p>
        <div className="tidy__tools">
          <Button aria-pressed={boxMode} onClick={() => { setBoxMode(!boxMode); hover.current = -1; redraw(); }}>▭ {t.box}</Button>
          <div className="tidy__seg" role="group" aria-label={t.pieceSize}>
            <Button aria-pressed={big} onClick={() => { setBig(true); hover.current = -1; }}>{t.big}</Button>
            <Button aria-pressed={!big} onClick={() => { setBig(false); hover.current = -1; }}>{t.small}</Button>
          </div>
          <span className="add-room__spacer" />
          <Button variant="quiet" disabled={!history.length} onClick={undo}>↶ {t.undo}</Button>
          <Button variant="quiet" disabled={!current.length} onClick={startAgain}>{t.startAgain}</Button>
        </div>
        <div className="tidy__canvas">
          {failed && <p className="field__problem" role="alert">{t.failed}</p>}
          {!base && !failed && <p className="tidy__loading" role="status">{t.loading}</p>}
          <canvas ref={photo} className={`tidy__photo${boxMode ? ' is-box' : ''}`} hidden={!base} aria-label={t.photoLabel} data-testid="tidy-photo"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={leave} />
        </div>
        <p className="tidy__how">{t.how}</p>
        <div className="add-room__foot">
          <Button onClick={onBack}>← {t.back}</Button>
          <span className="add-room__spacer" />
          <small className="tidy__saved">{t.saved}</small>
          <Button variant="main" onClick={() => onUse(steps)}>{t.use}</Button>
        </div>
      </div>
      <div className="tidy__side">
        <section className="tidy__card">
          <h3>{t.cartoon}</h3>
          <CartoonPreview product={preview} label={t.cartoon} />
        </section>
        <section className="tidy__card">
          <h3>{t.cutout}</h3>
          <canvas ref={cut} className="tidy__cut" aria-label={t.cutoutLabel} data-testid="tidy-cut" />
        </section>
      </div>
    </div>
  );
}
