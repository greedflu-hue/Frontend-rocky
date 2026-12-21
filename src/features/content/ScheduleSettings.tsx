import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { Select } from '../../components/Select';
import { errorMessage } from '../../lib/presentation';

type Schedule = { due_day: number; due_time: string; remind_day: number };
const days = Array.from({ length: 28 }, (_, index) => index + 1); // every month has these

/** Operators choose when next month's plan is due and when the reminders start. */
export function ScheduleSettings({ onSaved }: { onSaved: () => void }) {
  const [saved, setSaved] = useState<Schedule>();
  const [draft, setDraft] = useState<Schedule>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const show = (schedule: Schedule) => { setSaved(schedule); setDraft(schedule); };
  useEffect(() => { api<Schedule>('content/schedule/').then(show).catch(() => undefined); }, []);
  if (!saved || !draft) return null;

  async function save() {
    setBusy(true);
    setError('');
    try { show(await post<Schedule>('content/schedule/', draft)); onSaved(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  const same = saved.due_day === draft.due_day && saved.due_time === draft.due_time && saved.remind_day === draft.remind_day;
  return <details className="content-persona">
    <summary>กำหนดส่งวันที่ {saved.due_day} เวลา {saved.due_time.replace(':', '.')} น. เริ่มเตือนวันที่ {saved.remind_day}</summary>
    <form className="content-schedule" onSubmit={(event) => { event.preventDefault(); if (!busy && !same) void save(); }}>
      <div className="sv-form__field"><label htmlFor="schedule-remind">เริ่มเตือนวันที่</label>
        <Select id="schedule-remind" value={String(draft.remind_day)} onChange={(event) => setDraft({ ...draft, remind_day: Number(event.target.value) })}>
          {days.filter((day) => day <= draft.due_day).map((day) => <option key={day} value={day}>{day}</option>)}</Select></div>
      <div className="sv-form__field"><label htmlFor="schedule-due">กำหนดส่งวันที่</label>
        <Select id="schedule-due" value={String(draft.due_day)} onChange={(event) => { const due_day = Number(event.target.value); setDraft({ ...draft, due_day, remind_day: Math.min(draft.remind_day, due_day) }); }}>
          {days.map((day) => <option key={day} value={day}>{day}</option>)}</Select></div>
      <div className="sv-form__field"><label htmlFor="schedule-time">ก่อนเวลา</label>
        <input id="schedule-time" type="time" className="input" required value={draft.due_time} onChange={(event) => setDraft({ ...draft, due_time: event.target.value })} /></div>
      <button type="submit" className="btn btn--primary" disabled={busy || same || !draft.due_time}>{busy ? 'กำลังบันทึก…' : 'บันทึกวันเตือน'}</button>
    </form>
    {error && <p role="alert" className="content-error">{error}</p>}
    <p>ใช้กับทุกเดือน บนเว็บเตือนทุกวันจนกว่า Creator จะส่งงาน อีเมลส่งในวันแรก และทุกวันช่วง 3 วันสุดท้ายถึงวันกำหนดส่ง</p>
  </details>;
}
