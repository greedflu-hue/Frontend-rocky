import { useRef, useState, type FormEvent } from 'react';
import { post, type Report } from '../../api';
import { errorMessage } from '../../lib/presentation';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { controlStyles, panelStyles } from '../../components/uiStyles';

export function TeamReportForm({ clipId, onSave }: { clipId: number; onSave: (report: Report) => void }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setStatus('');
    const text = draft.trim();
    if (!text) {
      setError('เขียนรายงานก่อนบันทึก');
      input.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const report = await post<Report>('clips/' + clipId + '/reports/', { text });
      onSave(report);
      setDraft((current) => current.trim() === text ? '' : current);
      setStatus('บันทึกรายงานแล้ว');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }

  return <form className={`${panelStyles} p-[16px]`} noValidate onSubmit={submit}>
    <h2 className="text-[1.15rem] font-semibold">เพิ่มรายงานของทีม</h2>
    <label className="mt-3 mb-[5px] block font-semibold" htmlFor="report-text">ผลวิเคราะห์</label>
    <textarea ref={input} className={`${controlStyles} field-sizing-content min-h-[8.5rem] w-full resize-none`} id="report-text" value={draft} maxLength={100000}
      aria-invalid={!!error} aria-describedby={error ? 'report-error' : undefined}
      onChange={(event) => setDraft(event.target.value)} />
    {error && <Alert id="report-error">{error}</Alert>}
    <p role="status" className="min-h-[1.45rem] text-link">{status}</p>
    <Button type="submit" variant="primary" disabled={saving} aria-busy={saving}>{saving ? 'กำลังบันทึก' : 'บันทึกรายงาน'}</Button>
  </form>;
}
