import { useEffect } from 'react';
import './toast.css';

export interface ToastMessage {
  id: number;
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastProps {
  message: ToastMessage;
  onDismiss: () => void;
  /** APP-07.3: Undo stays for about 5 seconds. */
  timeoutMs?: number;
}

/** A small message in the corner, never over the room view. */
export function Toast({ message, onDismiss, timeoutMs = 5000 }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [message.id, onDismiss, timeoutMs]);
  return (
    <div className="toast" role="status" data-testid="toast">
      <span>{message.text}</span>
      {message.onUndo && (
        <button type="button" className="toast__undo" onClick={() => { message.onUndo?.(); onDismiss(); }}>
          {message.undoLabel ?? 'Undo'}
        </button>
      )}
    </div>
  );
}
