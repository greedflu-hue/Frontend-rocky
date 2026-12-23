import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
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

/** Briefs whose next step is this person's. Unlike a notice it stays until the step is done. */
export function BriefWaiting({ overview }: { overview?: Overview }) {
  const { pathname } = useLocation();
  const waiting = overview?.brief_waiting;
  if (!waiting || pathname === '/briefs') return null;
  return <div className="content-reminder" role="status">
    <p><b>{waiting.answer ? `มี ${waiting.count} บรีฟรอคุณกดรับงาน` : `มี ${waiting.count} บรีฟที่ KOL ขอให้แก้`}</b>
      <small>{waiting.answer ? 'กดรับงานแล้ว งานจะเข้าปฏิทินให้เอง' : 'แก้แล้วส่งอีกครั้ง เพื่อให้ KOL รับงาน'}</small></p>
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

/** Keeps the team's overview fresh for the bell and the reminders; asks again on every page change. */
export function useOverview(enabled: boolean, pathname: string) {
  const [overview, setOverview] = useState<Overview>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const look = () => { if (!document.hidden) api<Overview>('content/overview/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setOverview(result); })
      .catch(() => undefined); }; // the page itself still works without it
    look();
    const timer = window.setInterval(look, 15000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [enabled, pathname]);
  return overview;
}

/** News from an operator, a KOL or the system, behind a bell in the header. Each stays until it is acknowledged. */
export function NoticeBell({ notices }: { notices: Overview['notices'] }) {
  const [read, setRead] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const opened = pathname === '/briefs' ? Number(new URLSearchParams(search).get('id')) : 0;
  async function acknowledge(id: number) {
    setError('');
    try { await post(`content/notices/${id}/read/`); setRead((ids) => [...ids, id]); }
    catch (reason) { setError(errorMessage(reason)); }
  }
  const unread = (notices?.filter(({ id, brief }) => !read.includes(id) && !(brief && brief === opened)) ?? []).sort((a, b) => b.id - a.id);
  // News about the brief already on screen needs no telling.
  const seen = notices?.filter(({ id, brief }) => brief && brief === opened && !read.includes(id)).map(({ id }) => id).join();
  useEffect(() => { seen?.split(',').filter(Boolean).forEach((id) => void acknowledge(Number(id))); }, [seen]);

  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const follow = (id: number, path: string) => void acknowledge(id).then(() => { setOpen(false); navigate(path); });
  return <div className="sv-bell">
    <button ref={button} type="button" className="sv-header__find" aria-expanded={open} aria-controls="notice-panel" title="แจ้งเตือน"
      aria-label={unread.length ? `แจ้งเตือน ${unread.length} รายการ` : 'แจ้งเตือน'} onClick={() => setOpen(!open)}>
      <Bell size={20} aria-hidden="true" />{!!unread.length && <b aria-hidden="true">{unread.length > 9 ? '9+' : unread.length}</b>}</button>
    <span className="sr-only" role="status">{!!unread.length && `มีแจ้งเตือนใหม่ ${unread.length} รายการ`}</span>
    {open && <section ref={panel} id="notice-panel" className="sv-bell__panel" aria-label="แจ้งเตือน" tabIndex={-1}>
      <h2>แจ้งเตือน</h2>
      {error && <p role="alert" className="content-error">{error}</p>}
      {unread.length ? <ul>{unread.map((notice) => <li key={notice.id}>
        <p className="content-reminder__text">{notice.text}</p>
        <small>{notice.brief ? 'บรีฟ KOL' : notice.automatic ? 'ระบบแจ้ง' : 'จากผู้ดูแล'} {formatDate(notice.created_at)}</small>
        <div>
          <button type="button" className="btn" onClick={() => void acknowledge(notice.id).then(() => panel.current?.focus())}>รับทราบ</button>
          {notice.item && <button type="button" className="btn btn--primary" onClick={() => follow(notice.id, itemPath(notice.item!))}>เปิดงาน</button>}
          {notice.brief && <button type="button" className="btn btn--primary" onClick={() => follow(notice.id, `/briefs?id=${notice.brief}`)}>เปิดบรีฟ</button>}
        </div>
      </li>)}</ul> : <p>ไม่มีแจ้งเตือนใหม่</p>}
    </section>}
  </div>;
}

/** The calendar's reminders on every page but the calendar, which shows its own. */
export function SiteReminder({ overview }: { overview?: Overview }) {
  if (!(overview?.reminder || overview?.waiting_for_lead || overview?.results_due || overview?.brief_waiting)) return null;
  return <div className="home-wrap home-alert">
    <BriefWaiting overview={overview} />
    <WaitingForLead overview={overview} />
    <ResultsDue overview={overview} />
    {overview.reminder && <Reminder reminder={overview.reminder} link />}
  </div>;
}
