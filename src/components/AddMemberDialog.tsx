import { useState } from 'react';
import { post } from '../api';
import { errorMessage } from '../lib/presentation';
import { FormDialog } from './FormDialog';

export function AddMemberDialog<Result>({ onClose, onAdded }: { onClose: () => void; onAdded: (result: Result) => void }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(form: HTMLFormElement) {
    const name = username.trim();
    const wrong = !name ? 'กรอกชื่อผู้ใช้' : /^[\w.@+-]+$/.test(name) ? '' : 'ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข และ . _ - @ + โดยไม่เว้นวรรค';
    setProblem(wrong);
    if (!wrong) {
      setBusy(true);
      try { onAdded(await post<Result>('members/', { username: name, email: email.trim() })); return; }
      catch (failure) { setProblem(errorMessage(failure)); }
      finally { setBusy(false); }
    }
    form.querySelector<HTMLInputElement>('#member-name')?.focus();
  }

  return <FormDialog title="เพิ่มสมาชิก" submitLabel="เพิ่มสมาชิก" busyLabel="กำลังเพิ่ม" busy={busy} onClose={onClose}
    onSubmit={(form) => void submit(form)}>
    <div className="sv-form__field">
      <label htmlFor="member-name">ชื่อผู้ใช้</label>
      <input id="member-name" className="input" type="text" value={username} maxLength={150} autoComplete="off" autoCapitalize="none" spellCheck={false}
        aria-invalid={!!problem} aria-describedby="member-name-hint" onChange={(event) => { setUsername(event.target.value); setProblem(''); }} />
      <p id="member-name-hint" aria-live="polite" data-error={!!problem}>{problem || 'ภาษาอังกฤษหรือตัวเลข ไม่เว้นวรรค เช่น ploy.s'}</p>
    </div>
    <div className="sv-form__field">
      <label htmlFor="member-email">อีเมล (ไม่บังคับ)</label>
      <input id="member-email" className="input" type="email" value={email} maxLength={254} autoComplete="off" aria-describedby="member-email-hint"
        onChange={(event) => { setEmail(event.target.value); setProblem(''); }} />
      <p id="member-email-hint">ใช้ส่งแจ้งเตือนกำหนดส่งงานให้ Creator</p>
    </div>
    <p>เริ่มด้วยสิทธิ์สมาชิก ระบบจะให้รหัสผ่านชั่วคราวไปส่งต่อ</p>
  </FormDialog>;
}
