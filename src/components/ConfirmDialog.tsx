import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Alert } from './Alert';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  pendingLabel?: string;
  pending?: boolean;
  error?: string;
  children?: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open, title, description, cancelLabel, confirmLabel, pendingLabel, pending, error, children, onClose, onConfirm,
}: ConfirmDialogProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      element.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  return <dialog ref={dialog}
    className="confirm-dialog"
    aria-labelledby={id + '-title'} aria-describedby={id + '-description'}
    onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!pending) onClose();
      }
    }}
    onCancel={(event) => {
      event.preventDefault();
      if (!pending) onClose();
    }}>
    <div className="confirm-dialog__titlebar">
      <span>ShugarVibe Sight · ยืนยันรายการ</span>
      <button type="button" className="confirm-dialog__close" aria-label="ปิดหน้าต่าง" disabled={pending} onClick={onClose}>
        <X size={15} strokeWidth={3} aria-hidden="true" />
      </button>
    </div>
    <div className="confirm-dialog__body">
      <div className="confirm-dialog__icon" aria-hidden="true"><AlertTriangle size={25} strokeWidth={2.5} /></div>
      <div className="confirm-dialog__content">
        <h2 id={id + '-title'}>{title}</h2>
        <p id={id + '-description'}>{description}</p>
        {children && <div className="confirm-dialog__extra">{children}</div>}
        {error && <Alert className="mt-3">{error}</Alert>}
      </div>
    </div>
    <div className="confirm-dialog__actions">
      <button type="button" className="confirm-dialog__button" data-cancel disabled={pending} onClick={onClose}>{cancelLabel}</button>
      <button type="button" className="confirm-dialog__button" aria-disabled={pending} aria-busy={pending}
        onClick={() => { if (!pending) onConfirm(); }}>
        {pending ? pendingLabel : confirmLabel}
      </button>
    </div>
    {pending && <span role="status" className="sr-only">{pendingLabel}</span>}
  </dialog>;
}
