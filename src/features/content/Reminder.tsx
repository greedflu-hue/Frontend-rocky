import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, post } from '../../api';
import { errorMessage, formatDate } from '../../lib/presentation';
import { reminderText, type Overview } from './content';
import '../../styles/content.css';

export function Reminder({ reminder, link }: { reminder: NonNullable<Overview['reminder']>; link?: boolean }) {
  const { title, detail } = reminderText(reminder);
  return <div className="content-reminder" role="status" data-last={reminder.days_left === 0 || undefined}>
    <p><b>{title}</b><small>{detail}</small></p>
    {link && <Link className="btn btn--primary" to="/content">ไปส่งงาน</Link>}
  </div>;
}

/** Messages an operator sent; each stays until the creator acknowledges it. */
export function Notices({ notices }: { notices: Overview['notices'] }) {
  const [read, setRead] = useState<number[]>([]);
  const [error, setError] = useState('');
  async function acknowledge(id: number) {
    setError('');
    try { await post(`content/notices/${id}/read/`); setRead((ids) => [...ids, id]); }
    catch (reason) { setError(errorMessage(reason)); }
  }
  const unread = notices?.filter(({ id }) => !read.includes(id)) ?? [];
  return <>{unread.map((notice) => <div key={notice.id} className="content-reminder" role="status">
    <p><b className="content-reminder__text">{notice.text}</b><small>จากผู้ดูแล {formatDate(notice.created_at)}</small></p>
    <button type="button" className="btn" onClick={() => void acknowledge(notice.id)}>รับทราบ</button>
  </div>)}{error && <p role="alert" className="content-error">{error}</p>}</>;
}

/** The same reminder on every other page, so a creator sees it without opening the calendar. */
export function SiteReminder() {
  const [overview, setOverview] = useState<Overview>();
  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('content/overview/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setOverview(result); })
      .catch(() => undefined); // the page itself still works without it
    return () => controller.abort();
  }, []);
  if (!overview?.reminder && !overview?.notices?.length) return null;
  return <div className="home-wrap home-alert">
    <Notices notices={overview.notices} />
    {overview.reminder && <Reminder reminder={overview.reminder} link />}
  </div>;
}
