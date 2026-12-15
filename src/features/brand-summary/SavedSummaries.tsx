import { ArrowLeft, FileText } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type SavedSummary } from '../../api';
import { Loading } from '../../components/Loading';
import { Notice } from '../../components/RetroNotice';
import { errorMessage, formatDate } from '../../lib/presentation';
import { FeedbackRoadmap } from './FeedbackRoadmap';

const BrandSummaryReport = lazy(() => import('./BrandSummaryReport')
  .then((module) => ({ default: module.BrandSummaryReport })));

const sourceLabel = (summary: SavedSummary) => summary.source === 'automationflow' ? 'AutomationFlow' : 'ShugarVibe Sight';
const runLabel = (summary: SavedSummary) => summary.source_run_at ? formatDate(summary.source_run_at) : 'ไม่ทราบวันที่';

/** Summaries whose run was deleted: the run and its clips are gone, the report is kept. */
export function SavedSummaryList() {
  const [summaries, setSummaries] = useState<SavedSummary[]>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api<{ summaries: SavedSummary[] }>('brand-summary/saved/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setSummaries(result.summaries); })
      .catch((reason) => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    return () => controller.abort();
  }, []);

  if (error) return <Notice>โหลดผลสรุปจากรอบที่ลบแล้วไม่สำเร็จ: {error}</Notice>;
  if (!summaries?.length) return null;
  return <section className="sum-panel" aria-labelledby="saved-summaries-heading">
    <h2 id="saved-summaries-heading">ผลสรุปจากรอบที่ลบแล้ว</h2>
    <p className="sum-muted">รอบการทำงานและคลิปของรายงานเหล่านี้ถูกลบไปแล้ว ระบบเก็บผลสรุปไว้ให้เปิดอ่านได้</p>
    <ul className="sum-saved" aria-label="ผลสรุปจากรอบที่ลบแล้ว">
      {summaries.map((summary) => <li key={summary.id} className="sum-saved__item">
        <div>
          <strong>{summary.brand_name}</strong>
          <span className="sum-muted">จากรอบ {runLabel(summary)} · โมเดล {summary.model}</span>
        </div>
        <Link className="btn" to={'/brand-summary?' + new URLSearchParams({ saved: summary.id })}
          aria-label={`ดูรายงาน ${summary.brand_name} จากรอบ ${runLabel(summary)}`}>
          <FileText aria-hidden="true" size={16} />&nbsp;ดูรายงาน
        </Link>
      </li>)}
    </ul>
  </section>;
}

export function SavedSummaryReport({ id }: { id: string }) {
  const [summary, setSummary] = useState<SavedSummary>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setSummary(undefined); setError('');
    api<SavedSummary>(`brand-summary/saved/${encodeURIComponent(id)}/`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setSummary(result); })
      .catch((reason) => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    return () => controller.abort();
  }, [id]);

  const back = <Link className="btn" to="/brand-summary"><ArrowLeft aria-hidden="true" size={16} />&nbsp;กลับไปหน้าสรุปแบรนด์</Link>;
  return <div className="home-wrap">
    {error && <><Notice>เปิดรายงานไม่สำเร็จ: {error}</Notice><div>{back}</div></>}
    {!error && !summary && <Loading label="กำลังโหลดรายงาน" />}
    {summary && <section style={{ paddingBottom: 56 }} aria-labelledby="saved-summary-title">
      <div className="sum-report-head">
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">รายงานจากรอบที่ลบแล้ว</div>
          <h2 id="saved-summary-title">{summary.brand_name}</h2>
          <p>จากรอบ {runLabel(summary)} · โมเดล: {summary.model} · {sourceLabel(summary)}</p>
        </div>
        {back}
      </div>
      <div className="sum-report-grid">
        <article className="sum-article" aria-label="เนื้อหารายงาน">
          <Notice tone="warn">รอบการทำงานและคลิปต้นทางของรายงานนี้ถูกลบแล้ว ลิงก์ไปยังคลิปในรายงานอาจเปิดไม่ได้ · รายงานสร้างโดย AI โปรดตรวจตัวเลขก่อนนำไปใช้</Notice>
          <Suspense fallback={<Loading label="กำลังโหลดเนื้อหารายงาน" />}>
            <BrandSummaryReport report={summary.report ?? ''} />
          </Suspense>
        </article>
        <FeedbackRoadmap reportId={summary.id} />
      </div>
    </section>}
  </div>;
}
