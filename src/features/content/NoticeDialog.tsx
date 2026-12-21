import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { FormDialog } from '../../components/FormDialog';
import { Loading } from '../../components/Loading';
import { errorMessage, formatDate } from '../../lib/presentation';

type Notices = {
  creators: { id: number; username: string; waiting: boolean }[]; suggestion: string;
  sent: { id: number; to: string; text: string; created_at: string; read: boolean }[];
};

/** An operator writes to creators; the ones who have not sent next month's plan are chosen first. */
export function NoticeDialog({ onClose, onSent }: { onClose: () => void; onSent: (count: number) => void }) {
  const [data, setData] = useState<Notices>();
  const [to, setTo] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<Notices>('content/notices/', { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setData(result);
      setTo(result.creators.filter((person) => person.waiting).map((person) => person.id));
      setText(result.suggestion);
    }).catch((reason) => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    return () => controller.abort();
  }, []);

  async function send() {
    if (!data) return;
    if (!to.length) return setError('เลือกผู้รับอย่างน้อย 1 คน');
    if (!text.trim()) return setError('เขียนข้อความก่อนส่ง');
    setBusy(true);
    setError('');
    try { await post('content/notices/', { to, text }); onSent(to.length); }
    catch (reason) { setError(errorMessage(reason)); setBusy(false); }
  }

  return <FormDialog title="ส่งแจ้งเตือน" submitLabel={to.length ? `ส่งถึง ${to.length} คน` : 'ส่ง'} busyLabel="กำลังส่ง…" busy={busy} onClose={onClose} onSubmit={() => void send()}>
    {!data && !error && <Loading label="กำลังโหลดรายชื่อ" />}
    {data && !data.creators.length && <p>ยังไม่มี Creator ตั้งสิทธิ์ได้ที่หน้าจัดการสมาชิก</p>}
    {!!data?.creators.length && <>
      <fieldset className="sv-form__field content-platforms"><legend>ส่งถึง</legend>
        {data.creators.map(({ id, username, waiting }) => <label key={id}><input type="checkbox" checked={to.includes(id)}
          onChange={(event) => { setError(''); setTo(event.target.checked ? [...to, id] : to.filter((entry) => entry !== id)); }} />
          {username}{waiting && <small>ยังไม่ส่งงาน</small>}</label>)}</fieldset>
      <div className="sv-form__field"><label htmlFor="notice-text">ข้อความ</label>
        <textarea id="notice-text" className="textarea" rows={4} maxLength={500} value={text}
          onChange={(event) => { setError(''); setText(event.target.value); }} />
        <p>จะขึ้นด้านบนทุกหน้าของผู้รับ จนกว่าจะกดรับทราบ</p></div>
    </>}
    {error && <p role="alert" className="content-error">{error}</p>}
    {!!data?.sent.length && <details className="content-sent"><summary>ที่ส่งล่าสุด</summary>
      <ul>{data.sent.map((notice) => <li key={notice.id}><b>{notice.to}</b> {notice.read ? 'รับทราบแล้ว' : 'ยังไม่รับทราบ'}
        <small>{formatDate(notice.created_at)} · {notice.text}</small></li>)}</ul></details>}
  </FormDialog>;
}
