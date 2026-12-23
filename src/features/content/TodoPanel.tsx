import { useState } from 'react';
import { ArrowRight, BarChart3, Check, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { dueText, itemPath, nextStep, type Overview, type Viewer } from './content';
import { DayTile } from './Progress';

const FIRST = 3;

/** Everything that waits for this person, in any month, as one short list on top of the calendar. */
export function TodoPanel({ overview, viewer }: { overview: Overview; viewer: Viewer }) {
  const [all, setAll] = useState(false);
  const { brief_waiting: brief, waiting_for_lead: approvals, waiting_item, results_due: results, results_item, todo = [] } = overview;
  const cards = [
    ...brief ? [{ key: 'brief', to: brief.count > 1 ? '/briefs' : `/briefs?id=${brief.id}`, mark: <FileText size={22} />,
      name: `${brief.count} บรีฟ`, text: brief.answer ? 'อ่านแล้วตอบรับ' : 'แก้ตามที่ KOL ขอ แล้วส่งใหม่', due: '' }] : [],
    ...approvals && waiting_item ? [{ key: 'approve', to: itemPath(waiting_item), mark: <Check size={22} />, name: `${approvals} งานรออนุมัติ`, text: 'อ่านแล้วอนุมัติ', due: '' }] : [],
    ...results && results_item ? [{ key: 'results', to: itemPath(results_item), mark: <BarChart3 size={22} />, name: `${results} งานครบวันประเมินผล`, text: 'กรอกยอดหลังโพสต์', due: '' }] : [],
    ...todo.map((job) => ({ key: String(job.id), to: itemPath(job), mark: undefined, date: job.plan_date, name: job.name || 'ยังไม่ตั้งชื่อ',
      text: nextStep({ ...job, creator: viewer.username }, viewer).text,
      due: job.draft_due && job.status !== 'draft_approved' ? dueText('ส่งดราฟต์', job.draft_due) : dueText('โพสต์', job.plan_date) })),
  ];
  if (!cards.length) return null;
  return <section className="todo" aria-labelledby="todo-title">
    <div className="todo__head"><h2 id="todo-title">ถึงตาคุณ {cards.length} เรื่อง</h2>
      {cards.length > FIRST && <button type="button" className="link-button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'ย่อ' : 'ดูทั้งหมด'}</button>}</div>
    <ul>{(all ? cards : cards.slice(0, FIRST)).map((card) => <li key={card.key}><Link to={card.to}>
      {'date' in card && card.date ? <DayTile date={card.date} /> : <span className="day-tile" aria-hidden="true">{card.mark}</span>}
      <span><b>{card.name}</b><span className="todo__step">{card.text}</span>{card.due && <small>{card.due}</small>}</span>
      <ArrowRight size={18} aria-hidden="true" /></Link></li>)}</ul>
  </section>;
}
