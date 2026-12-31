import { useEffect, useRef, type ReactNode } from 'react';
import './dialog.css';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** For a dialog with its own size and layout. */
  className?: string;
  /** A wide box whose middle scrolls by itself. Anything given here sits beside the title. */
  wide?: ReactNode;
}

/** A centred dialog on a soft scrim. Escape or clicking outside closes it. */
export function Dialog({ title, onClose, children, className = '', wide = false }: DialogProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const find = (what: string) => box.current?.querySelector<HTMLElement>(what);
    const first = find('button[data-autofocus]:not(:disabled)') ?? find('input, button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [onClose]);
  return (
    <div className="dialog-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`dialog${wide === false ? '' : ' dialog--wide'} ${className}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" ref={box}>
        {wide === false ? <h2 id="dialog-title">{title}</h2> : <div className="dialog__top"><h2 id="dialog-title">{title}</h2>{wide}</div>}
        {children}
      </div>
    </div>
  );
}
