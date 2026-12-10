import './wordmark.css';

interface WordmarkProps {
  size?: 'small' | 'medium' | 'large';
  /** Adds the opening animation's per-letter hooks (APP-08). */
  animated?: boolean;
}

// The plop. wordmark: tomato letters, cobalt full stop, Shrikhand.
export function Wordmark({ size = 'medium', animated = false }: WordmarkProps) {
  return (
    <span className={`wordmark wordmark--${size}${animated ? ' wordmark--animated' : ''}`} role="img" aria-label="plop.">
      {['p', 'l', 'o', 'p'].map((letter, i) => (
        <span key={i} className="wordmark__letter" aria-hidden="true">{letter}</span>
      ))}
      <span className="wordmark__dot" aria-hidden="true">
        .<span className="wordmark__splash" />
      </span>
    </span>
  );
}
