import { useState, type FormEvent } from 'react';
import { api, post } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Select } from '../../components/Select';
import { controlStyles } from '../../components/uiStyles';
import { errorMessage, formatDate } from '../../lib/presentation';
import type { SourceReport, TrackedPost } from './tracking';

/** Links a clip to a report, or corrects the link, so its feedback reaches the right brand's next report. */
export function LinkReport({ item, onSaved }: { item: TrackedPost; onSaved: () => void }) {
  const [reports, setReports] = useState<SourceReport[]>();
  const [reportId, setReportId] = useState(item.source_report?.id ?? '');
  const [recommendation, setRecommendation] = useState(item.recommendation);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setError('');
    try { setReports((await api<{ reports: SourceReport[] }>('jsw/tracking/source-reports/')).reports); }
    catch (failure) { setError(errorMessage(failure)); }
  }

  function cancel() {
    setReports(undefined);
    setReportId(item.source_report?.id ?? '');
    setRecommendation(item.recommendation);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post(`jsw/tracking/posts/${item.id}/source-report/`, {
        source_summary_job_id: reportId, recommendation, adaptation: item.adaptation,
      });
      setReports(undefined);
      onSaved();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  // A linked clip rarely needs this, so the correction stays one quiet line until it is opened.
  if (item.source_report && !reports) return <div className="mt-2">
    <button type="button" onClick={() => void load()} className="min-h-11 text-sm font-semibold text-link hover:underline">เชื่อมรายงานผิด? เปลี่ยนรายงาน</button>
    {error && <Alert>{error}</Alert>}
  </div>;

  return <section className="mt-4 rounded-xl border border-line bg-canvas p-4" aria-labelledby={`link-report-${item.id}`}>
    <h3 id={`link-report-${item.id}`} className="text-sm font-semibold">{item.source_report ? 'เปลี่ยนรายงานที่เชื่อม' : 'ยังไม่เชื่อมกับรายงานแบรนด์'}</h3>
    <p className="mt-1 text-xs leading-5 text-muted">{item.source_report
      ? 'เปลี่ยนรายงานหรือแก้ข้อแนะนำได้ มีผลกับรายงานที่สร้างใหม่เท่านั้น'
      : 'AI จะยังไม่อ่าน feedback ของคลิปนี้ ถ้าเป็นคลิปที่ทีมลองทำ ให้เชื่อมกับรายงานของแบรนด์นั้น'}</p>
    {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    {!reports ? <div className="mt-3"><Button onClick={() => void load()}>เชื่อมรายงาน</Button></div>
      : reports.length === 0 ? <p className="mt-3 text-sm">ยังไม่มีรายงานแบรนด์ที่เสร็จสมบูรณ์</p>
        : <form onSubmit={submit} className="mt-3 grid gap-3">
          <label className="grid gap-1 text-sm font-semibold">
            รายงานอ้างอิง
            <Select value={reportId} onChange={(event) => setReportId(event.target.value)} className={controlStyles}>
              <option value="">เลือกรายงาน</option>
              {reports.map((report) => <option key={report.id} value={report.id}>{report.brand_name} · {formatDate(report.created_at)}</option>)}
            </Select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            ข้อแนะนำหรือวิธีที่ลองในคลิปนี้
            <textarea value={recommendation} required maxLength={10000} rows={2}
              onChange={(event) => setRecommendation(event.target.value)} className={controlStyles} />
          </label>
          <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={busy || !reportId}>บันทึกการเชื่อม</Button>
            <Button disabled={busy} onClick={cancel}>ยกเลิก</Button></div>
        </form>}
  </section>;
}
