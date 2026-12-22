import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { api, post } from '../api';
import { AddMemberDialog } from '../components/AddMemberDialog';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Loading } from '../components/Loading';
import { Toast } from '../components/Toast';
import { providerNames, type Provider } from '../features/auth/social';
import { errorMessage, formatDate } from '../lib/presentation';
import { useMenu } from '../lib/useMenu';
import '../styles/retro-library.css';
import '../styles/members.css';

type Member = {
  id: number; username: string; email: string; role: 'owner' | 'operator' | 'creator' | 'member'; status: 'active' | 'pending' | 'closed';
  social?: Provider[]; joined_at: string; last_login: string | null; you: boolean; editable: boolean;
};
type Change = 'approve' | 'reject' | 'promote' | 'demote' | 'close' | 'reopen' | 'reset' | 'makeCreator' | 'removeCreator' | 'email';
type Pending = { change: Change; member: Member };

const roles = { owner: 'ผู้ดูแลหลัก', operator: 'ผู้ดูแล', creator: 'Creator', member: 'สมาชิก' };

const changes: Record<Change, { label: string; done: string; body?: object; ask?: { title: string; text: string } }> = {
  approve: { label: 'อนุมัติ', done: 'เข้าใช้งานได้แล้ว', body: { active: true } },
  reject: { label: 'ปฏิเสธ', done: 'ไม่ได้รับอนุมัติ ย้ายไปบัญชีที่ปิดแล้ว', body: { active: false },
    ask: { title: 'ปฏิเสธคำขอของ', text: 'บัญชีนี้จะย้ายไปอยู่ในบัญชีที่ปิด และเปิดใหม่ได้ภายหลัง' } },
  promote: { label: 'ตั้งเป็นผู้ดูแล', done: 'เป็นผู้ดูแลแล้ว', body: { operator: true },
    ask: { title: 'ให้สิทธิ์ผู้ดูแลแก่', text: 'ผู้ดูแลสั่งดึงข้อมูล สร้างรายงาน ส่ง LINE และจัดการสมาชิกได้' } },
  demote: { label: 'ถอนสิทธิ์ผู้ดูแล', done: 'เป็นสมาชิกทั่วไปแล้ว', body: { operator: false },
    ask: { title: 'ถอนสิทธิ์ผู้ดูแลของ', text: 'ยังดูข้อมูลได้ตามเดิม แต่สั่งงานและจัดการสมาชิกไม่ได้' } },
  makeCreator: { label: 'ตั้งเป็น Creator', done: 'เป็น Creator แล้ว', body: { creator: true },
    ask: { title: 'ตั้งเป็น Creator ให้', text: 'ใช้หน้าปฏิทินคอนเทนต์ วางแผนและส่งงานให้ AI ตรวจได้ เห็นเฉพาะงานของตัวเอง' } },
  removeCreator: { label: 'ถอนสิทธิ์ Creator', done: 'เป็นสมาชิกทั่วไปแล้ว', body: { creator: false } },
  close: { label: 'ปิดบัญชี', done: 'ถูกปิดบัญชีแล้ว', body: { active: false },
    ask: { title: 'ปิดบัญชี', text: 'จะถูกออกจากระบบทันทีและเข้าใช้งานไม่ได้ งานที่เคยทำไว้ยังอยู่ครบ และเปิดบัญชีใหม่ได้ภายหลัง' } },
  reopen: { label: 'เปิดบัญชีอีกครั้ง', done: 'เข้าใช้งานได้แล้วในสิทธิ์สมาชิก', body: { active: true } },
  email: { label: 'แก้อีเมล', done: '' },
  reset: { label: 'ตั้งรหัสผ่านชั่วคราว', done: '',
    ask: { title: 'ตั้งรหัสผ่านชั่วคราวให้', text: 'รหัสเดิมและบัญชี Google, Facebook, TikTok ที่เชื่อมไว้จะใช้ไม่ได้ และทุกเครื่องที่ใช้บัญชีนี้ต้องเข้าสู่ระบบใหม่' } },
};

export function MembersPage({ operator }: { operator: boolean }) {
  const [members, setMembers] = useState<Member[]>();
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<Pending | null>(null);
  const [issued, setIssued] = useState<{ username: string; password: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [emailing, setEmailing] = useState<Member | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!operator) return;
    const controller = new AbortController();
    setFailure('');
    api<{ members: Member[] }>('members/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setMembers(result.members); })
      .catch((reason) => { if (!controller.signal.aborted) setFailure(errorMessage(reason)); });
    return () => controller.abort();
  }, [operator, attempt]);

  // After adding someone, the field that had focus is gone: go back to the button instead of the top of the page.
  const inWindow = adding || !!issued;
  useEffect(() => inWindow ? () => { if (document.activeElement?.matches('body, dialog *')) addButton.current?.focus(); } : undefined, [inWindow]);

  async function run({ change, member }: Pending) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (change === 'reset') {
        const { password } = await post<{ password: string }>(`members/${member.id}/password/`);
        setCopied('');
        setIssued({ username: member.username, password });
      } else {
        setMembers((await post<{ members: Member[] }>(`members/${member.id}/`, changes[change].body)).members);
        setNotice(`${member.username} ${changes[change].done}`);
      }
      setAsking(null);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  function choose(change: Change, member: Member) {
    setError('');
    if (change === 'email') setEmailing(member);
    else if (changes[change].ask) setAsking({ change, member });
    else void run({ change, member });
  }

  async function saveEmail(form: HTMLFormElement) {
    if (!emailing) return;
    const email = String(new FormData(form).get('email') ?? '').trim();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setMembers((await post<{ members: Member[] }>(`members/${emailing.id}/`, { email })).members);
      setNotice(email ? `บันทึกอีเมลของ ${emailing.username} แล้ว` : `ลบอีเมลของ ${emailing.username} แล้ว`);
      setEmailing(null);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  async function copy() {
    if (!issued) return;
    try { await navigator.clipboard.writeText(issued.password); setCopied('คัดลอกแล้ว'); }
    catch { setCopied('คัดลอกไม่สำเร็จ ลากคลุมรหัสแล้วคัดลอกเอง'); }
  }

  const ask = asking && changes[asking.change].ask;
  const group = (status: Member['status']) => members?.filter((member) => member.status === status) ?? [];
  const pending = group('pending'), active = group('active'), closed = group('closed');

  return <div className="home-wrap run-page members">
    <header className="library-head">
      <div className="library-head__copy">
        <h1>จัดการสมาชิก</h1>
        <p>เพิ่มคน กำหนดสิทธิ์ และดูแลบัญชีของทีม</p>
      </div>
      {operator && <button ref={addButton} type="button" className="btn btn--primary" disabled={!members || busy} onClick={() => setAdding(true)}>
        <Plus size={16} aria-hidden="true" />เพิ่มสมาชิก</button>}
    </header>
    {!operator ? <p className="members__empty">หน้านี้ใช้ได้เฉพาะผู้ดูแล ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลของทีม</p> : <>
      {failure && <div className="members__failure"><Alert className="mb-0">โหลดรายชื่อไม่สำเร็จ: {failure}</Alert>
        <button type="button" className="btn" onClick={() => setAttempt((value) => value + 1)}>ลองอีกครั้ง</button></div>}
      {error && !asking && !emailing && <Alert>{error}</Alert>}
      {!members && !failure && <Loading label="กำลังโหลดรายชื่อสมาชิก" />}
      {members && <>
        {pending.length > 0 && <section aria-labelledby="members-pending">
          <h2 id="members-pending">รออนุมัติ <span>({pending.length})</span></h2>
          <ul className="members__list" data-tone="waiting">{pending.map((member) => <Row key={member.id} member={member} email={member.email}
            note={`ขอเข้าร่วม ${formatDate(member.joined_at)}${member.social?.length ? ` · ผ่าน ${member.social.map((name) => providerNames[name]).join(', ')}` : ''}`}>
            <button type="button" className="btn" disabled={busy} aria-label={`ปฏิเสธ ${member.username}`} onClick={() => choose('reject', member)}>ปฏิเสธ</button>
            <button type="button" className="btn btn--primary" disabled={busy} aria-label={`อนุมัติ ${member.username}`} onClick={() => choose('approve', member)}>อนุมัติ</button>
          </Row>)}</ul>
        </section>}
        <section aria-labelledby="members-active">
          <h2 id="members-active">สมาชิก <span>({active.length})</span></h2>
          <ul className="members__list">{active.map((member) => <Row key={member.id} member={member}
            email={member.email || (member.role === 'creator' ? 'ยังไม่มีอีเมล จะไม่ได้รับแจ้งเตือนทางอีเมล' : '')}
            note={member.last_login ? `เข้าสู่ระบบล่าสุด ${formatDate(member.last_login)}` : 'ยังไม่เคยเข้าสู่ระบบ'}>
            {member.editable && <ManageMenu member={member} busy={busy} onChoose={choose} />}
          </Row>)}</ul>
        </section>
        {closed.length > 0 && <section aria-labelledby="members-closed">
          <h2 id="members-closed">บัญชีที่ปิด <span>({closed.length})</span></h2>
          <ul className="members__list">{closed.map((member) => <Row key={member.id} member={member} note="เข้าใช้งานไม่ได้">
            {member.editable && <button type="button" className="btn" disabled={busy} aria-label={`เปิดบัญชี ${member.username} อีกครั้ง`}
              onClick={() => choose('reopen', member)}>เปิดบัญชีอีกครั้ง</button>}
          </Row>)}</ul>
        </section>}
      </>}
    </>}
    {adding && <AddMemberDialog<{ members: Member[]; username: string; password: string }> onClose={() => setAdding(false)} onAdded={(added) => {
      setAdding(false);
      setMembers(added.members);
      setCopied('');
      setIssued({ username: added.username, password: added.password });
    }} />}
    {emailing && <FormDialog title={`อีเมลของ ${emailing.username}`} submitLabel="บันทึก" busyLabel="กำลังบันทึก" busy={busy}
      onClose={() => { setEmailing(null); setError(''); }} onSubmit={(form) => void saveEmail(form)}>
      <div className="sv-form__field">
        <label htmlFor="edit-email">อีเมล</label>
        <input id="edit-email" name="email" className="input" type="email" defaultValue={emailing.email} maxLength={254} autoComplete="off"
          aria-invalid={!!error} aria-describedby="edit-email-hint" onChange={() => setError('')} />
        <p id="edit-email-hint" aria-live="polite" data-error={!!error}>{error || 'ใช้ส่งแจ้งเตือนกำหนดส่งงานให้ Creator เว้นว่างเพื่อลบ'}</p>
      </div>
    </FormDialog>}
    <ConfirmDialog open={!!ask} title={ask ? `${ask.title} ${asking.member.username}?` : ''} description={ask?.text ?? ''}
      cancelLabel="ยกเลิก" confirmLabel={asking ? changes[asking.change].label : ''} pendingLabel="กำลังบันทึก" pending={busy} error={error}
      onClose={() => { setAsking(null); setError(''); }} onConfirm={() => { if (asking) void run(asking); }} />
    <ConfirmDialog open={!!issued} title={`รหัสผ่านชั่วคราวของ ${issued?.username ?? ''}`}
      description="รหัสนี้แสดงครั้งเดียว ส่งให้เจ้าของบัญชีพร้อมชื่อผู้ใช้ แล้วบอกให้เปลี่ยนรหัสเองจากเมนูบัญชีมุมขวาบน"
      cancelLabel="ปิด" confirmLabel="คัดลอกรหัส" onClose={() => setIssued(null)} onConfirm={() => void copy()}>
      <code className="members__password">{issued?.password}</code>
      <span className="members__copied" role="status">{copied}</span>
    </ConfirmDialog>
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}

function Row({ member, note, email, children }: { member: Member; note: string; email?: string; children?: ReactNode }) {
  return <li>
    <span className="sv-user__avatar" aria-hidden="true">{member.username.charAt(0).toUpperCase()}</span>
    <div className="members__who">
      <b>{member.username}</b>{member.you && <span className="members__you">คุณ</span>}
      <small>{note}</small>
      {email && <small>{email}</small>}
    </div>
    {member.status === 'active' && <span className="members__role" data-role={member.role}>{roles[member.role]}</span>}
    <div className="members__actions">{children}</div>
  </li>;
}

function ManageMenu({ member, busy, onChoose }: { member: Member; busy: boolean; onChoose: (change: Change, member: Member) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useMenu(open, () => setOpen(false), button, menu);
  const items: Change[] = [...(member.role === 'owner' ? [] : [member.role === 'operator' ? 'demote' as const : 'promote' as const]),
    ...(member.role === 'member' ? ['makeCreator' as const] : member.role === 'creator' ? ['removeCreator' as const] : []), 'email', 'reset', 'close'];
  return <div className="sv-account">
    <button ref={button} type="button" className="btn" disabled={busy} aria-label={`จัดการ ${member.username}`} aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen((value) => !value)}>จัดการ<ChevronDown size={14} aria-hidden="true" /></button>
    {open && <div ref={menu} className="sv-menu" role="menu" aria-label={`จัดการ ${member.username}`}>
      {items.map((change) => <button key={change} type="button" role="menuitem" onClick={() => {
        button.current?.focus(); // so closing the question returns here
        setOpen(false);
        onChoose(change, member);
      }}>{changes[change].label}</button>)}
    </div>}
  </div>;
}
