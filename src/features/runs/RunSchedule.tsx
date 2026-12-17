import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { post, type Runs, type Schedule } from '../../api';
import { Button } from '../../components/Button';
import { FormDialog } from '../../components/FormDialog';
import { panelStyles } from '../../components/uiStyles';
import { errorMessage, formatDate } from '../../lib/presentation';
import { stageLabels } from './RunSelectionForm';
import { weekdays, weekdayText } from './scheduleText';

function ScheduleDialog({ schedule, onClose, onSaved }: {
  schedule: Schedule | null; onClose: () => void; onSaved: (schedule: Schedule) => void;
}) {
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true);
  const [time, setTime] = useState(schedule?.time ?? '08:00');
  const [days, setDays] = useState(schedule?.weekdays ?? weekdays.map((_, day) => day));
  const [problem, setProblem] = useState<{ field: 'time' | 'days' | 'server'; text: string }>();
  const [busy, setBusy] = useState(false);

  async function submit(form: HTMLFormElement) {
    const wrong = !time ? 'time' : !days.length ? 'days' : undefined;
    if (wrong) {
      setProblem({ field: wrong, text: wrong === 'time' ? 'เลือกเวลาให้ครบ' : 'เลือกอย่างน้อยหนึ่งวัน' });
      form.querySelector<HTMLInputElement>(wrong === 'time' ? '#schedule-time' : '.sv-days input')?.focus();
      return;
    }
    setProblem(undefined);
    setBusy(true);
    try {
      onSaved(await post<Schedule>('runs/schedule/', {
        enabled, time, weekdays: days,
        brand_ids: schedule?.brand_ids ?? null, stages: schedule?.stages ?? ['kalodata', 'video'],
      }));
    } catch (failure) { setProblem({ field: 'server', text: errorMessage(failure) }); setBusy(false); }
  }

  return <FormDialog title="ตั้งเวลาดึงข้อมูล" submitLabel="บันทึกเวลา" busyLabel="กำลังบันทึก" busy={busy} onClose={onClose}
    onSubmit={(form) => void submit(form)}>
    <label className="sv-form__show">
      <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />ดึงข้อมูลอัตโนมัติ
    </label>
    <div className="sv-form__field">
      <label htmlFor="schedule-time">เวลา (ประเทศไทย)</label>
      <input id="schedule-time" className="input" type="time" required value={time}
        aria-invalid={problem?.field === 'time'} aria-describedby="schedule-time-error"
        onChange={(event) => { setTime(event.target.value); setProblem(undefined); }} />
      <p id="schedule-time-error" aria-live="polite" data-error="true">{problem?.field === 'time' && problem.text}</p>
    </div>
    <fieldset className="sv-form__field" aria-describedby="schedule-days-error">
      <legend>วันที่ดึง</legend>
      <div className="sv-days">{weekdays.map(([short, name], day) => <label key={name}>
        <input type="checkbox" aria-label={'วัน' + name} checked={days.includes(day)} onChange={(event) => {
          const { checked } = event.target;
          setDays((previous) => checked ? [...previous, day] : previous.filter((item) => item !== day));
          setProblem(undefined);
        }} />{short}</label>)}</div>
      <p id="schedule-days-error" aria-live="polite" data-error="true">{problem?.field === 'days' && problem.text}</p>
    </fieldset>
    <p aria-live="polite" className={problem?.field === 'server' ? 'text-error-ink' : undefined}>{problem?.field === 'server' ? problem.text
      : !enabled ? 'ปิดอยู่ บอทจะไม่เริ่มรอบเอง ยังกดเริ่มเองได้'
        : time && days.length > 0 && 'บอทจะเริ่มดึง' + weekdayText(days) + ' เวลา ' + time + ' น.'}</p>
  </FormDialog>;
}

export function RunSchedule({ data, operator, onSaved }: {
  data?: Runs; operator: boolean; onSaved: (schedule: Schedule) => void;
}) {
  const [editing, setEditing] = useState(false);
  const schedule = data?.schedule;
  // The server leaves TikTok links out while they are paused.
  const stages = schedule?.stages.filter((stage) => stage !== 'tiktok_url').map((stage) => stageLabels[stage]);

  return <section className={panelStyles + ' run-form run-schedule'} aria-labelledby="schedule-title">
    <div className="run-form__heading">
      <div>
        <h2 id="schedule-title">ตั้งเวลาดึงข้อมูล</h2>
        <p className="run-schedule__when">{!data ? 'กำลังโหลดเวลาที่ตั้งไว้' : !schedule ? 'ยังไม่ได้ตั้งเวลา'
          : !schedule.enabled ? 'ปิดการดึงอัตโนมัติอยู่' : weekdayText(schedule.weekdays) + ' เวลา ' + schedule.time + ' น.'}</p>
        {schedule?.next_run_at && <p>{Date.parse(schedule.next_run_at) < Date.now() ? 'ถึงเวลาแล้ว รอบอทเริ่มรอบ' : 'รอบถัดไป'} {formatDate(schedule.next_run_at)}</p>}
        {schedule && <p>{schedule.brand_ids ? schedule.brand_ids.length + ' แบรนด์' : 'ทุกแบรนด์ในรายการ'} · {stages?.join(' · ')}</p>}
        {schedule?.message && <p>{schedule.message}</p>}
      </div>
      {operator && data && <Button onClick={() => setEditing(true)}>
        <CalendarClock size={16} aria-hidden="true" />{schedule ? 'แก้เวลา' : 'ตั้งเวลา'}</Button>}
    </div>
    {editing && <ScheduleDialog schedule={schedule ?? null} onClose={() => setEditing(false)}
      onSaved={(saved) => { setEditing(false); onSaved(saved); }} />}
  </section>;
}
