import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './button.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** main: the one loud tomato button per screen. outline: secondary. quiet: a softer outline (APP-11.1). */
  variant?: 'main' | 'outline' | 'quiet';
  big?: boolean;
  /** Slimmer sides, for a button beside words in a narrow panel. */
  compact?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'outline', big = false, compact = false, icon, children, className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`button button--${variant}${big ? ' button--big' : ''}${compact ? ' button--compact' : ''} ${className}`} {...rest}>
      {icon}
      {children}
    </button>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="button__icon">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
