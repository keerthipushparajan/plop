import { useState, type ReactNode } from 'react';
import './fold.css';

/** Which folds are open, kept while the app runs so moving from wall to wall doesn't close them. */
const kept = new Map<string, boolean>();
export const isFoldOpen = (id: string) => kept.get(id) ?? false;

/** Something that folds away under a + until it is opened, with a short summary beside its title. */
export function Fold({ id, title, summary, children }: { id: string; title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(kept.get(id) ?? false);
  return (
    <details className="fold" open={open} onToggle={(e) => { const now = e.currentTarget.open; kept.set(id, now); setOpen(now); }}>
      <summary>{title}{summary && <span>{summary}</span>}</summary>
      <div className="fold__body">{children}</div>
    </details>
  );
}
