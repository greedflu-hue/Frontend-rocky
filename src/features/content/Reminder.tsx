import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, post } from '../../api';
import { errorMessage, formatDate } from '../../lib/presentation';
import { itemPath, reminderText, type Overview } from './content';
import '../../styles/content.css';

export function Reminder({ reminder, link }: { reminder: NonNullable<Overview['reminder']>; link?: boolean }) {
  const { title, detail } = reminderText(reminder);
  return <div className="content-reminder" role="status" data-last={reminder.days_left === 0 || undefined}>
    <p><b>{title}</b><small>{detail}</small></p>
    {link && <Link className="btn btn--primary" to="/content">ไปส่งงาน</Link>}
  </div>;
}

/** Work the owner has to approve; it goes away by itself once nothing waits. */
export function WaitingForLead({ overview }: { overview?: Overview }) {
  if (!overview?.waiting_for_lead) return null;
  return <div className="content-reminder" role="status">
    <p><b>มี {overview.waiting_for_lead} งานรอคุณอนุมัติ</b></p>
    {overview.waiting_item && <Link className="btn btn--primary" to={itemPath(overview.waiting_item)}>ไปตรวจ</Link>}
  </div>;
}

/** Posts old enough to be judged, still without numbers. */
export function ResultsDue({ overview }: { overview?: Overview }) {
  if (!overview?.results_due) return null;
  return <div className="content-reminder" role="status">
    <p><b>มี {overview.results_due} งานครบวันประเมินผล</b><small>กรอกยอดหลังโพสต์ให้ AI สรุปผล</small></p>
    {overview.results_item && <Link className="btn btn--primary" to={itemPath(overview.results_item)}>ไปกรอกยอด</Link>}
  </div>;
}

/** Messages from an operator, and automatic ones about an item; each stays until the creator acknowledges it. */
export function Notices({ notices }: { notices: Overview['notices'] }) {
  const [read, setRead] = useState<number[]>([]);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  async function acknowledge(id: number) {
    setError('');
    try { await post(`content/notices/${id}/read/`); setRead((ids) => [...ids, id]); }
    catch (reason) { setError(errorMessage(reason)); }
  }
  const unread = notices?.filter(({ id }) => !read.includes(id)) ?? [];
  return <>{unread.map((notice) => <div key={notice.id} className="content-reminder" role="status">
    <p><b className="content-reminder__text">{notice.text}</b><small>{notice.automatic ? 'ระบบแจ้ง' : 'จากผู้ดูแล'} {formatDate(notice.created_at)}</small></p>
    <span className="content-actions">
      <button type="button" className="btn" onClick={() => void acknowledge(notice.id)}>รับทราบ</button>
      {notice.item && <button type="button" className="btn btn--primary" onClick={() => void acknowledge(notice.id).then(() => navigate(itemPath(notice.item!)))}>เปิดงาน</button>}
    </span>
  </div>)}{error && <p role="alert" className="content-error">{error}</p>}</>;
}

/** The same reminders on every other page, so nobody has to open the calendar to see them. */
export function SiteReminder() {
  const [overview, setOverview] = useState<Overview>();
  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('content/overview/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setOverview(result); })
      .catch(() => undefined); // the page itself still works without it
    return () => controller.abort();
  }, []);
  if (!overview?.reminder && !overview?.notices?.length && !overview?.waiting_for_lead && !overview?.results_due) return null;
  return <div className="home-wrap home-alert">
    <WaitingForLead overview={overview} />
    <ResultsDue overview={overview} />
    <Notices notices={overview.notices} />
    {overview.reminder && <Reminder reminder={overview.reminder} link />}
  </div>;
}
