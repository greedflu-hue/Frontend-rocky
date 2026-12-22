import { useState, type FormEvent } from 'react';
import { post } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { CharCount } from '../../components/CharCount';
import { controlStyles } from '../../components/uiStyles';
import { errorMessage, formatDate } from '../../lib/presentation';
import { outcomes, type TrackedPost, type TrackingFeedback } from './tracking';
import { Select } from '../../components/Select';

export function TeamFeedback({ item, onSaved }: { item: TrackedPost; onSaved: () => void }) {
  const [outcome, setOutcome] = useState<TrackingFeedback['outcome'] | ''>('');
  const [observations, setObservations] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    if (!outcome) {
      setError('เลือกผลการทดลองก่อนบันทึก');
      setBusy(false);
      return;
    }
    try {
      await post<TrackingFeedback>(`jsw/tracking/posts/${item.id}/feedback/`, {
        outcome, observations, next_action: nextAction,
      });
      setOutcome('');
      setObservations('');
      setNextAction('');
      setNotice('บันทึก feedback แล้ว');
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-7 border-t border-line pt-5" aria-labelledby={`feedback-title-${item.id}`}>
    <h3 id={`feedback-title-${item.id}`} tabIndex={-1} className="scroll-mt-28 font-semibold outline-none">Feedback จากทีม</h3>
    <p className="mt-1 text-sm leading-6 text-muted">บันทึกใหม่ได้เรื่อยๆ ของเดิมไม่หาย
      {item.source_report && ` AI จะอ่านรายการล่าสุดตอนสร้างรายงาน ${item.source_report.brand_name} ครั้งถัดไป`}</p>
    {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    {notice && <p role="status" className="mt-3 rounded-lg border border-blue-line bg-sky-panel p-3 text-sm">{notice}</p>}
    <form onSubmit={submit} className="mt-4 grid gap-3">
      <label className="grid gap-1 text-sm font-semibold">
        ผลการทดลอง
        <Select value={outcome} onChange={(event) => {
          const selected = outcomes.find((option) => option.value === event.target.value);
          setOutcome(selected?.value ?? '');
        }}
          className={controlStyles}>
          <option value="">เลือกผลการทดลอง</option>
          {outcomes.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        สิ่งที่สังเกตหรือเรียนรู้
        <textarea value={observations} onChange={(event) => setObservations(event.target.value)}
          maxLength={10000} rows={3} className={controlStyles} />
        <CharCount value={observations} max={10000} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        สิ่งที่จะทดลองต่อ
        <textarea value={nextAction} onChange={(event) => setNextAction(event.target.value)}
          maxLength={10000} rows={2} className={controlStyles} />
        <CharCount value={nextAction} max={10000} />
      </label>
      <div><Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>บันทึก feedback</Button></div>
    </form>
    <ol className="mt-5 grid gap-3" aria-label="ประวัติ feedback">
      {item.feedback.map((entry) => <li key={entry.id} className="rounded-xl border border-line bg-canvas p-4">
        <p className="text-sm font-semibold">{outcomes.find((option) => option.value === entry.outcome)?.label ?? entry.outcome}</p>
        <p className="mt-1 text-xs text-muted">{entry.author} · {formatDate(entry.created_at)}</p>
        {entry.observations && <p className="mt-3 whitespace-pre-wrap text-sm">{entry.observations}</p>}
        {entry.next_action && <p className="mt-2 text-sm"><strong>ทดลองต่อ:</strong> {entry.next_action}</p>}
      </li>)}
    </ol>
  </section>;
}
