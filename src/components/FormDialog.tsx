import { useId, useLayoutEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** A short form in a dialog. Mount it to open it; the cursor starts in the first visible field. */
export function FormDialog({ title, submitLabel, busyLabel, busy, onClose, onSubmit, children }: {
  title: string; submitLabel: string; busyLabel: string; busy: boolean;
  onClose: () => void; onSubmit: (form: HTMLFormElement) => void; children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.querySelector<HTMLInputElement>('input:not([hidden])')?.focus(); // showModal lands on the close button
  }, []);

  return <dialog ref={dialog} className="confirm-dialog" aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form noValidate onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!busy) onSubmit(event.currentTarget); }}>
      <div className="confirm-dialog__titlebar">
        <h2 id={id}>{title}</h2>
        <button type="button" className="confirm-dialog__close" aria-label="ปิดหน้าต่าง" disabled={busy} onClick={onClose}>
          <X size={15} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <div className="sv-form">{children}</div>
      <div className="confirm-dialog__actions">
        <button type="button" className="confirm-dialog__button" data-cancel disabled={busy} onClick={onClose}>ยกเลิก</button>
        <button type="submit" className="confirm-dialog__button" aria-disabled={busy} aria-busy={busy}>{busy ? busyLabel : submitLabel}</button>
      </div>
    </form>
  </dialog>;
}
