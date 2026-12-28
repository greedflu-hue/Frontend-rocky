import { useEffect, useRef, useState } from 'react';
import { formatDate } from '../../lib/presentation';
import type { Brief } from './brief';

/** Notes about this job, between the people of the team. */
export function BriefMessages({ brief, username, busy, onSend }: { brief: Brief; username: string; busy: boolean; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const log = useRef<HTMLUListElement>(null);
  const count = brief.messages.length;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [count]);
  return <section id="brief-messages" tabIndex={-1} aria-labelledby="brief-messages-title"><h2 id="brief-messages-title">ข้อความในทีม</h2>
    {count ? <ul ref={log} className="brief-log" aria-live="polite">{brief.messages.map((entry) => <li key={entry.id} data-mine={entry.author === username || undefined}>
      <small>{entry.author} · {formatDate(entry.created_at)}</small><p>{entry.text}</p></li>)}</ul>
      : <p>ยังไม่มีข้อความ จดหรือคุยเรื่องงานนี้กับทีมได้ที่นี่ KOL ไม่เห็น</p>}
    <form onSubmit={async (event) => { event.preventDefault(); if (text.trim() && await onSend(text)) setText(''); }}>
      <textarea className="textarea" rows={2} maxLength={2000} aria-label="เขียนข้อความ" placeholder="เขียนข้อความ" value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="btn" disabled={busy || !text.trim()}>ส่งข้อความ</button></form>
  </section>;
}
