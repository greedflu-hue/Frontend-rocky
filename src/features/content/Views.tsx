import { useState } from 'react';
import { Check } from 'lucide-react';
import { formatDay } from '../../lib/presentation';
import { boardColumns, monthDays, today, turnLabels, type ContentItem, type Step } from './content';
import { StepText } from './Progress';

type Props = { items: ContentItem[]; stepOf: (item: ContentItem) => Step; onSelect: (item: ContentItem) => void };

/** The month by step: what is still a concept on the left, what is posted on the right. */
export function Board({ items, stepOf, onSelect, showCreator, owner, busy, onApprove }: Props & {
  showCreator: boolean; owner: boolean; busy: boolean; onApprove: (item: ContentItem) => void;
}) {
  return <div className="content-board">{boardColumns.map((column) => {
    const cards = items.filter((item) => column.statuses.includes(item.status));
    return <section key={column.title} aria-label={column.title}>
      <h2>{column.title}<span>{cards.length}</span></h2>
      {cards.length ? <ul>{cards.map((item) => <li key={item.id} className="content-card">
        <button type="button" onClick={() => onSelect(item)}>
          <b>{item.concept_name || 'ยังไม่ตั้งชื่อ'}</b>
          <small>{[formatDay(item.plan_date), item.platforms.join(' · '), showCreator ? item.creator : ''].filter(Boolean).join(' · ')}</small>
          <StepText step={stepOf(item)} />
        </button>
        {owner && (item.status === 'pending_lead' || item.status === 'draft_pending_lead') &&
          <button type="button" className="btn" disabled={busy} onClick={() => onApprove(item)}><Check size={16} aria-hidden="true" />อนุมัติ</button>}
      </li>)}</ul> : <p>ไม่มีงาน</p>}
    </section>;
  })}</div>;
}

const weekdays = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

/** The month at a glance. A job its creator may still edit can be dragged to another day. */
export function Calendar({ month, items, selected, stepOf, onSelect, onAdd, canMove, onMove }: Props & {
  month: string; selected?: number; onAdd: (date: string) => void; canMove: (item: ContentItem) => boolean; onMove: (item: ContentItem, date: string) => void;
}) {
  const [dragged, setDragged] = useState<ContentItem>();
  const [over, setOver] = useState<string>();
  const days = monthDays(month), now = today();
  const cells = [...days, ...Array<null>((7 - days.length % 7) % 7).fill(null)];
  const busyWeeks = new Set(cells.flatMap((date, index) => date && items.some((item) => item.plan_date === date) ? [Math.floor(index / 7)] : []));
  const drop = () => { setDragged(undefined); setOver(undefined); };
  return <><div className="content-calendar">
    {weekdays.map((day) => <b key={day}>{day}</b>)}
    {cells.map((date, index) => {
      const quiet = !busyWeeks.has(Math.floor(index / 7)) || undefined;
      if (!date) return <div key={`pad-${index}`} data-empty data-quiet={quiet} />;
      const day = items.filter((item) => item.plan_date === date);
      return <div key={date} data-quiet={quiet} data-today={date === now || undefined} data-past={date < now || undefined} data-free={!day.length || undefined} data-over={over === date || undefined}
        onDragOver={(event) => { if (!dragged) return; event.preventDefault(); setOver(date); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(undefined); }}
        onDrop={(event) => { event.preventDefault(); if (dragged && dragged.plan_date !== date) onMove(dragged, date); drop(); }}>
        <button type="button" className="content-calendar__add" aria-label={`เพิ่มงานวันที่ ${formatDay(date)}`} onClick={() => onAdd(date)} />
        <span>{Number(date.slice(8))}</span>
        {day.map((item) => { const step = stepOf(item); return <button key={item.id} type="button" className="content-calendar__item" data-turn={step.turn} aria-haspopup="dialog" aria-expanded={item.id === selected}
          draggable={canMove(item)} onDragStart={(event) => { event.dataTransfer.setData('text/plain', String(item.id)); event.dataTransfer.effectAllowed = 'move'; setDragged(item); }} onDragEnd={drop}
          title={canMove(item) ? 'กดเพื่อเปิด หรือลากไปวันอื่น' : undefined} onClick={() => onSelect(item)}>
          <b>{item.concept_name || 'ยังไม่ตั้งชื่อ'}</b><StepText step={step} /></button>; })}
      </div>;
    })}
  </div>
  <ul className="content-key">{Object.entries(turnLabels).map(([turn, label]) => <li key={turn}><span className="step-text" data-turn={turn}>{label}</span></li>)}</ul></>;
}
