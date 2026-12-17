import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { post } from '../api';
import { errorMessage } from '../lib/presentation';
import { Alert } from './Alert';
import { PasswordStrength } from './PasswordStrength';

const fields = [
  ['current', 'รหัสผ่านปัจจุบัน', 'current-password'],
  ['next', 'รหัสผ่านใหม่', 'new-password'],
  ['confirm', 'ยืนยันรหัสผ่านใหม่', 'new-password'],
] as const;
type Field = typeof fields[number][0];

function problems(values: Record<Field, string>): Partial<Record<Field, string>> {
  return {
    current: values.current ? '' : 'กรอกรหัสผ่านปัจจุบัน',
    next: values.next.length < 8 ? 'ใช้อย่างน้อย 8 ตัวอักษร' : values.next === values.current ? 'ต้องไม่ซ้ำกับรหัสเดิม' : '',
    confirm: values.confirm && values.confirm === values.next ? '' : values.confirm ? 'ยังไม่ตรงกับรหัสผ่านใหม่' : 'กรอกรหัสผ่านใหม่อีกครั้ง',
  };
}

export function ChangePasswordDialog({ username, onClose, onChanged }: {
  username: string; onClose: () => void; onChanged: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Record<Field, string>>({ current: '', next: '', confirm: '' });
  const [checked, setChecked] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const found = problems(values);

  useLayoutEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.querySelector<HTMLInputElement>('#password-current')?.focus(); // showModal lands on the close button
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setChecked(true);
    const bad = fields.find(([name]) => found[name]);
    if (bad) { event.currentTarget.querySelector<HTMLInputElement>(`#password-${bad[0]}`)?.focus(); return; }
    setBusy(true);
    setError('');
    try {
      await post('auth/password/', { current_password: values.current, new_password: values.next });
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="confirm-dialog" aria-labelledby="password-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form noValidate onSubmit={submit}>
      <div className="confirm-dialog__titlebar">
        <h2 id="password-title">เปลี่ยนรหัสผ่าน</h2>
        <button type="button" className="confirm-dialog__close" aria-label="ปิดหน้าต่าง" disabled={busy} onClick={onClose}>
          <X size={15} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <div className="sv-password">
        {/* Tells password managers which account to update. */}
        <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        {fields.map(([name, label, autoComplete]) => {
          const problem = checked && found[name];
          return <div key={name} className="sv-password__field">
            <label htmlFor={`password-${name}`}>{label}</label>
            <input id={`password-${name}`} className="input" type={show ? 'text' : 'password'} autoComplete={autoComplete} maxLength={256}
              value={values[name]} aria-invalid={!!problem} aria-describedby={`password-${name}-hint`}
              onChange={(event) => { const { value } = event.target; setError(''); setValues((old) => ({ ...old, [name]: value })); }} />
            {name === 'next' && values.next && <PasswordStrength password={values.next} className="sv-password__strength" />}
            <p id={`password-${name}-hint`} aria-live="polite" data-error={!!problem}>
              {problem || (name === 'next' && !values.next && 'อย่างน้อย 8 ตัวอักษร')}</p>
          </div>;
        })}
        <label className="sv-password__show"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />แสดงรหัสผ่าน</label>
        {error && <Alert className="mb-0">{error}</Alert>}
      </div>
      <div className="confirm-dialog__actions">
        <button type="button" className="confirm-dialog__button" data-cancel disabled={busy} onClick={onClose}>ยกเลิก</button>
        <button type="submit" className="confirm-dialog__button" aria-disabled={busy} aria-busy={busy}>
          {busy ? 'กำลังเปลี่ยน' : 'เปลี่ยนรหัสผ่าน'}</button>
      </div>
    </form>
  </dialog>;
}
