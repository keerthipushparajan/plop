import { useEffect } from 'react';
import './toast.css';

export interface ToastMessage {
  id: number;
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
  /** For a longer sentence: how long it stays, instead of the screen's usual time. */
  stayMs?: number;
}

interface ToastProps {
  message: ToastMessage;
  onDismiss: () => void;
  /** APP-07.3: Undo stays for about 5 seconds. */
  timeoutMs?: number;
}

/** A small message in the corner, never over the room view. */
export function Toast({ message, onDismiss, timeoutMs = 5000 }: ToastProps) {
  const stay = message.stayMs ?? timeoutMs;
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, stay);
    return () => window.clearTimeout(timer);
  }, [message.id, onDismiss, stay]);
  return (
    <div className="toast" role="status" data-testid="toast">
      <span>{message.text}</span>
      {message.onUndo && (
        <button type="button" className="toast__undo" onClick={() => { message.onUndo?.(); onDismiss(); }}>
          {message.undoLabel ?? 'undo'}
        </button>
      )}
    </div>
  );
}
