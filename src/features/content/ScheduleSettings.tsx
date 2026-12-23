import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { FormDialog } from '../../components/FormDialog';
import { Loading } from '../../components/Loading';
import { Select } from '../../components/Select';
import { errorMessage } from '../../lib/presentation';

type Schedule = { due_day: number; due_time: string; remind_day: number; result_days: number; revise_to_lead: boolean };
const days = Array.from({ length: 28 }, (_, index) => index + 1); // every month has these

/** Operators choose when next month's plan is due, when reminders start, and how returned work and results are handled. */
export function ScheduleSettings({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [saved, setSaved] = useState<Schedule>();
  const [draft, setDraft] = useState<Schedule>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const show = (schedule: Schedule) => { setSaved(schedule); setDraft(schedule); };
  useEffect(() => { api<Schedule>('content/schedule/').then(show).catch((reason) => setError(errorMessage(reason))); }, []);
  if (!saved || !draft) return <FormDialog title="กำหนดส่งและการเตือน" busy={false} onClose={onClose}>
    {error ? <p role="alert" className="content-error">{error}</p> : <Loading label="กำลังโหลดการตั้งค่า" />}</FormDialog>;

  async function save() {
    setBusy(true);
    setError('');
    try { show(await post<Schedule>('content/schedule/', draft)); onSaved(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  const same = (Object.keys(saved) as (keyof Schedule)[]).every((name) => saved[name] === draft[name]);
  return <FormDialog title="กำหนดส่งและการเตือน" submitLabel="บันทึก" busyLabel="กำลังบันทึก…" busy={busy} onClose={onClose}
    onSubmit={() => { if (!draft.due_time) setError('ใส่เวลากำหนดส่ง'); else if (same) onClose(); else void save(); }}>
    <p>ใช้กับทุกเดือน บนเว็บเตือนทุกวันจนกว่า Creator จะส่งงาน อีเมลส่งในวันแรก และทุกวันช่วง 3 วันสุดท้ายถึงวันกำหนดส่ง</p>
    <div className="content-schedule">
      <div className="sv-form__field"><label htmlFor="schedule-remind">เริ่มเตือนวันที่</label>
        <Select id="schedule-remind" value={String(draft.remind_day)} onChange={(event) => setDraft({ ...draft, remind_day: Number(event.target.value) })}>
          {days.filter((day) => day <= draft.due_day).map((day) => <option key={day} value={day}>{day}</option>)}</Select></div>
      <div className="sv-form__field"><label htmlFor="schedule-due">กำหนดส่งวันที่</label>
        <Select id="schedule-due" value={String(draft.due_day)} onChange={(event) => { const due_day = Number(event.target.value); setDraft({ ...draft, due_day, remind_day: Math.min(draft.remind_day, due_day) }); }}>
          {days.map((day) => <option key={day} value={day}>{day}</option>)}</Select></div>
      <div className="sv-form__field"><label htmlFor="schedule-time">ก่อนเวลา</label>
        <input id="schedule-time" type="time" className="input" required value={draft.due_time} onChange={(event) => setDraft({ ...draft, due_time: event.target.value })} /></div>
      <div className="sv-form__field"><label htmlFor="schedule-result">ประเมินผลเมื่อครบ</label>
        <Select id="schedule-result" value={String(draft.result_days)} onChange={(event) => setDraft({ ...draft, result_days: Number(event.target.value) })}>
          {Array.from({ length: 30 }, (_, index) => <option key={index} value={index + 1}>{index + 1} วัน</option>)}</Select></div>
      <div className="sv-form__field" data-wide><label htmlFor="schedule-return">งานที่ผู้ดูแลหลักส่งกลับ เมื่อแก้แล้ว</label>
        <Select id="schedule-return" value={draft.revise_to_lead ? 'lead' : 'ai'} onChange={(event) => setDraft({ ...draft, revise_to_lead: event.target.value === 'lead' })}>
          <option value="ai">ให้ AI ตรวจอีกครั้ง</option><option value="lead">ส่งตรงถึงผู้ดูแลหลัก</option></Select></div>
    </div>
    {error && <p role="alert" className="content-error">{error}</p>}
  </FormDialog>;
}
