import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { reminderText, type Overview } from './content';
import '../../styles/content.css';

export function Reminder({ reminder, link }: { reminder: NonNullable<Overview['reminder']>; link?: boolean }) {
  const { title, detail } = reminderText(reminder);
  return <div className="content-reminder" role="status" data-last={reminder.days_left === 0 || undefined}>
    <p><b>{title}</b><small>{detail}</small></p>
    {link && <Link className="btn btn--primary" to="/content">ไปส่งงาน</Link>}
  </div>;
}

/** The same reminder on every other page, so a creator sees it without opening the calendar. */
export function SiteReminder() {
  const [reminder, setReminder] = useState<Overview['reminder']>(null);
  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('content/overview/', { signal: controller.signal })
      .then((overview) => { if (!controller.signal.aborted) setReminder(overview.reminder); })
      .catch(() => undefined); // the page itself still works without it
    return () => controller.abort();
  }, []);
  return reminder && <div className="home-wrap home-alert"><Reminder reminder={reminder} link /></div>;
}
