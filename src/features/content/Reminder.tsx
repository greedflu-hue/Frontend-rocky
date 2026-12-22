import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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

/** Briefs whose next step is this person's. Unlike the popup it stays until the step is done. */
export function BriefWaiting({ overview }: { overview?: Overview }) {
  const { pathname } = useLocation();
  const waiting = overview?.brief_waiting;
  if (!waiting || pathname === '/briefs') return null;
  return <div className="content-reminder" role="status">
    <p><b>{waiting.answer ? `มี ${waiting.count} บรีฟรอคุณกดรับงาน` : `มี ${waiting.count} บรีฟที่ KOL ขอให้แก้`}</b>
      <small>{waiting.answer ? 'กดรับงานแล้ว งานจะเข้าปฏิทินคอนเทนต์ให้เอง' : 'แก้แล้วส่งอีกครั้ง เพื่อให้ KOL รับงาน'}</small></p>
    <Link className="btn btn--primary" to={waiting.count > 1 ? '/briefs' : `/briefs?id=${waiting.id}`}>เปิดบรีฟ</Link>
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

const HIDDEN = 'sv-notices-hidden';

/** News in the corner of every page: from an operator, a KOL or the system. The latest shows first and stays until it is
 * acknowledged; hiding it leaves a bell, until something newer arrives. */
function Notices({ notices }: { notices: Overview['notices'] }) {
  const [read, setRead] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(() => Number(sessionStorage.getItem(HIDDEN)));
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const opened = pathname === '/briefs' ? Number(new URLSearchParams(search).get('id')) : 0;
  async function acknowledge(id: number) {
    setError('');
    try { await post(`content/notices/${id}/read/`); setRead((ids) => [...ids, id]); }
    catch (reason) { setError(errorMessage(reason)); }
  }
  const unread = notices?.filter(({ id, brief }) => !read.includes(id) && !(brief && brief === opened)) ?? [];
  const hide = (id: number) => { sessionStorage.setItem(HIDDEN, String(id)); setHidden(id); };
  // News about the brief already on screen needs no banner.
  const seen = notices?.filter(({ id, brief }) => brief && brief === opened && !read.includes(id)).map(({ id }) => id).join();
  useEffect(() => { seen?.split(',').filter(Boolean).forEach((id) => void acknowledge(Number(id))); }, [seen]);
  const newest = Math.max(0, ...unread.map(({ id }) => id));
  const notice = unread.find(({ id }) => id === newest);
  if (notice && newest <= hidden) return <button type="button" className="notice-bell" aria-label={`เปิดแจ้งเตือน ${unread.length} รายการ`} onClick={() => hide(0)}>
    <Bell size={18} aria-hidden="true" /><b>{unread.length}</b></button>;
  return <section className="notice-popups" aria-label="แจ้งเตือน" aria-live="polite">{notice && <div key={notice.id} className="notice-popup">
    <div className="notice-popup__head"><Bell size={18} aria-hidden="true" /><span>แจ้งเตือน{unread.length > 1 && ` ${unread.length} รายการ`}</span>
      <button type="button" aria-label="ซ่อนไว้ก่อน" title="ซ่อนไว้ก่อน" onClick={() => hide(newest)}><X size={16} aria-hidden="true" /></button></div>
    <p><b className="content-reminder__text">{notice.text}</b><small>{notice.brief ? 'บรีฟ KOL' : notice.automatic ? 'ระบบแจ้ง' : 'จากผู้ดูแล'} {formatDate(notice.created_at)}</small></p>
    <span className="content-actions">
      <button type="button" className="btn" onClick={() => void acknowledge(notice.id)}>รับทราบ</button>
      {notice.item && <button type="button" className="btn btn--primary" onClick={() => void acknowledge(notice.id).then(() => navigate(itemPath(notice.item!)))}>เปิดงาน</button>}
      {notice.brief && <button type="button" className="btn btn--primary" onClick={() => void acknowledge(notice.id).then(() => navigate(`/briefs?id=${notice.brief}`))}>เปิดบรีฟ</button>}
    </span>
    {error && <p role="alert" className="content-error">{error}</p>}
  </div>}</section>;
}

/** Popups on every page, and the calendar's reminders on every page but the calendar, which shows its own. */
export function SiteReminder({ calendar }: { calendar: boolean }) {
  const [overview, setOverview] = useState<Overview>();
  useEffect(() => {
    const controller = new AbortController();
    const look = () => { if (!document.hidden) api<Overview>('content/overview/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setOverview(result); })
      .catch(() => undefined); }; // the page itself still works without it
    look();
    const timer = window.setInterval(look, 15000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);
  return <>
    <Notices notices={overview?.notices} />
    {!calendar && !!(overview?.reminder || overview?.waiting_for_lead || overview?.results_due || overview?.brief_waiting) && <div className="home-wrap home-alert">
      <BriefWaiting overview={overview} />
      <WaitingForLead overview={overview} />
      <ResultsDue overview={overview} />
      {overview.reminder && <Reminder reminder={overview.reminder} link />}
    </div>}
  </>;
}
