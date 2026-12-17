import { useState } from 'react';
import { post } from '../api';
import { errorMessage } from '../lib/presentation';
import { Alert } from './Alert';
import { FormDialog } from './FormDialog';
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
  const [values, setValues] = useState<Record<Field, string>>({ current: '', next: '', confirm: '' });
  const [checked, setChecked] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const found = problems(values);

  async function submit(form: HTMLFormElement) {
    setChecked(true);
    const bad = fields.find(([name]) => found[name]);
    if (bad) { form.querySelector<HTMLInputElement>(`#password-${bad[0]}`)?.focus(); return; }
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

  return <FormDialog title="เปลี่ยนรหัสผ่าน" submitLabel="เปลี่ยนรหัสผ่าน" busyLabel="กำลังเปลี่ยน" busy={busy} onClose={onClose}
    onSubmit={(form) => void submit(form)}>
    {/* Tells password managers which account to update. */}
    <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
    {fields.map(([name, label, autoComplete]) => {
      const problem = checked && found[name];
      return <div key={name} className="sv-form__field">
        <label htmlFor={`password-${name}`}>{label}</label>
        <input id={`password-${name}`} className="input" type={show ? 'text' : 'password'} autoComplete={autoComplete} maxLength={256}
          value={values[name]} aria-invalid={!!problem} aria-describedby={`password-${name}-hint`}
          onChange={(event) => { const { value } = event.target; setError(''); setValues((old) => ({ ...old, [name]: value })); }} />
        {name === 'next' && values.next && <PasswordStrength password={values.next} className="sv-form__strength" />}
        <p id={`password-${name}-hint`} aria-live="polite" data-error={!!problem}>
          {problem || (name === 'next' && !values.next && 'อย่างน้อย 8 ตัวอักษร')}</p>
      </div>;
    })}
    <label className="sv-form__show"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />แสดงรหัสผ่าน</label>
    {error && <Alert className="mb-0">{error}</Alert>}
  </FormDialog>;
}
