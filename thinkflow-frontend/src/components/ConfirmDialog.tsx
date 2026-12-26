import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog = ({
  open,
  title,
  text,
  confirmLabel = 'Delete',
  cancelLabel = 'Keep it',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const [closing, setClosing] = useState(false);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setClosing(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => confirmRef.current?.focus(), 60);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        requestCancel();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
      previous?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, busy]);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    },
    [],
  );

  const requestCancel = () => {
    if (busy || closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => onCancel(), 160);
  };

  if (!open) return null;

  return createPortal(
    <div className={`modal-layer${closing ? ' is-closing' : ''}`} role="presentation">
      <div className="modal-backdrop" onClick={requestCancel} />
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-text"
      >
        <button
          type="button"
          className="modal-close"
          aria-label="Close dialog"
          onClick={requestCancel}
          disabled={busy}
        >
          <X size={16} />
        </button>
        <span className="modal-icon" aria-hidden="true">
          <Trash size={19} />
        </span>
        <h2 className="modal-title" id="confirm-dialog-title">
          {title}
        </h2>
        <p className="modal-text" id="confirm-dialog-text">
          {text}
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={requestCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className="btn btn-solid-danger btn-sm"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <span className="btn-spinner" aria-hidden="true" />}
            {busy ? 'Removing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ConfirmDialog;
