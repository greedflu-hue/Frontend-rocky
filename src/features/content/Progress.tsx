import { Check } from 'lucide-react';
import { road, type Step } from './content';

const part = (value: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('th-TH', { ...options, timeZone: 'Asia/Bangkok' }).format(new Date(`${value.slice(0, 10)}T12:00:00+07:00`));

/** The posting day as a calendar leaf: the same mark for a job on the calendar and brief pages. */
export function DayTile({ date }: { date: string }) {
  return <span className="day-tile" data-empty={!date || undefined}>{date ? <><b>{part(date, { day: 'numeric' })}</b><small>{part(date, { month: 'short' })}</small></> : <small>ยังไม่<br />ตั้งวัน</small>}</span>;
}

/** The whole road with names, for one job on its own. A job without a brief starts at the second step. */
export function Road({ at, from = 1 }: { at: number; from?: number }) {
  return <ol className="road" aria-label="ขั้นตอนของงาน">{road.slice(from).map((name, index) => {
    const step = index + from, state = step < at ? 'done' : step === at ? 'now' : undefined;
    return <li key={name} data-state={state} aria-current={state === 'now' ? 'step' : undefined}>
      <i aria-hidden="true">{state === 'done' ? <Check size={14} strokeWidth={3} /> : index + 1}</i><span>{name}{state === 'done' && <span className="sr-only"> เสร็จแล้ว</span>}</span></li>;
  })}</ol>;
}

/** The same road in one short line, for lists. */
export function RoadLine({ at, from = 1 }: { at: number; from?: number }) {
  const names = road.slice(from), step = Math.min(at - from, names.length - 1);
  return <span className="road-line"><span aria-hidden="true">{names.map((name, index) => <i key={name} data-state={index < at - from ? 'done' : index === at - from ? 'now' : undefined} />)}</span>
    <small>ขั้น {step + 1} จาก {names.length} · {names[step]}</small></span>;
}

export const StepText = ({ step }: { step: Step }) => <span className="step-text" data-turn={step.turn}>{step.text}</span>;
