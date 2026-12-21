import { Check } from 'lucide-react';
import { formatDay } from '../../lib/presentation';
import { boardColumns, monthDays, statusLabels, type ContentItem } from './content';
import { Track } from './Track';

type Props = { items: ContentItem[]; selected?: number; onSelect: (item: ContentItem) => void };

export function Board({ items, selected, onSelect, owner, busy, onApprove }: Props & {
  owner: boolean; busy: boolean; onApprove: (item: ContentItem) => void;
}) {
  return <div className="content-board">{boardColumns.map((column) => {
      const cards = items.filter((item) => column.statuses.includes(item.status));
      return <section key={column.title} aria-label={column.title} data-col={boardColumns.indexOf(column)}>
        <h3>{column.title}{!!cards.length && <span>{cards.length}</span>}</h3>
        <ul>{cards.map((item) => {
          const score = item.performance_feedback.score ?? item.draft_ai_feedback.score ?? item.ai_feedback.score;
          return <li key={item.id} className="content-card" data-selected={item.id === selected || undefined}>
            <button type="button" aria-pressed={item.id === selected} onClick={() => onSelect(item)}>
              <b>{item.concept_name || 'ยังไม่ตั้งชื่อ concept'}</b>
              <small>{[formatDay(item.plan_date), item.platforms.join(' · '), score === undefined ? '' : `AI ${score}`].filter(Boolean).join(' · ')}</small>
              <span className="content-status" data-state={item.status}>{statusLabels[item.status]}</span>
              <Track item={item} />
            </button>
            {owner && (item.status === 'pending_lead' || item.status === 'draft_pending_lead') &&
              <button type="button" className="btn" disabled={busy} onClick={() => onApprove(item)}><Check size={16} aria-hidden="true" />อนุมัติ</button>}
          </li>;
        })}</ul>
      </section>;
    })}</div>;
}

const columnOf = (item: ContentItem) => boardColumns.findIndex((column) => column.statuses.includes(item.status));

export function Calendar({ month, items, selected, onSelect, onAdd }: Props & { month: string; onAdd: (date: string) => void }) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  return <><ul className="content-key">{boardColumns.map((column, index) => <li key={column.title} data-col={index}>{column.title}</li>)}</ul>
  <div className="content-calendar">
    {['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((day) => <b key={day}>{day}</b>)}
    {monthDays(month).map((date, index) => {
      const day = date ? items.filter((item) => item.plan_date === date) : [];
      return <div key={date ?? `pad-${index}`} data-empty={!date || undefined} data-today={date === today || undefined} data-weekend={index % 7 > 4 || undefined} data-end={index % 7 > 3 || undefined}>
        {date && <><button type="button" className="content-calendar__add" aria-label={`เพิ่มงานวันที่ ${formatDay(date)}`} onClick={() => onAdd(date)} />
          <span>{Number(date.slice(8))}</span>
          {day.map((item) => <button key={item.id} type="button" data-col={columnOf(item)} aria-pressed={item.id === selected}
            aria-label={`${item.concept_name || 'ยังไม่ตั้งชื่อ'} · ${statusLabels[item.status]}`} onClick={() => onSelect(item)}>{item.concept_name || 'ยังไม่ตั้งชื่อ'}</button>)}</>}
        {!!day.length && <ul className="content-peek">{day.map((item) => <li key={item.id} data-col={columnOf(item)}>
          <b>{item.concept_name || 'ยังไม่ตั้งชื่อ'}</b>
          <small>{statusLabels[item.status]}</small>
          <small>{[item.format, item.platforms.join(' · ')].filter(Boolean).join(' · ')}</small>
          {item.caption && <p>{item.caption}</p>}
          <Track item={item} />
        </li>)}</ul>}
      </div>;
    })}
  </div></>;
}
