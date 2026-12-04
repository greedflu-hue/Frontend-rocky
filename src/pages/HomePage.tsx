import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type ComparisonJob, type ComparisonQuota, type ComparisonSource } from '../api';
import { LinePreview } from '../features/brand-summary/LinePreview';
import { reportRecommendations } from '../features/brand-summary/reportText';
import { errorMessage, formatDate, formatDay } from '../lib/presentation';

interface Library {
  jobs: ComparisonJob[]; has_next: boolean; quota: ComparisonQuota;
  latest_report: ComparisonJob | null; report_unchanged: boolean; worker_online: boolean;
}

const activeStatuses = ['queued', 'running'];
const statusTags: Record<string, [string, string]> = {
  complete: ['สำเร็จ', 'tag--sage'], queued: ['รอ worker', 'tag--mustard'],
  running: ['กำลังวิเคราะห์', 'tag--mustard'], failed: ['ไม่สำเร็จ', 'tag--pink'],
};
const letter = (index: number) => (index < 26 ? String.fromCharCode(65 + index) : String(index + 1));
const reportLink = (id: string) => `/brand-comparisons?report=${id}`;

function brandNames(sources: ComparisonSource[], limit = 3) {
  const names = sources.slice(0, limit).map((source) => source.brand_name).join(' · ');
  return sources.length > limit ? `${names} +${sources.length - limit}` : names;
}

export function HomePage() {
  const [library, setLibrary] = useState<Library>();
  const [libraryError, setLibraryError] = useState('');
  const [libraryVersion, setLibraryVersion] = useState(0);
  const reportCache = useRef<ComparisonJob | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function load() {
      try {
        const cached = reportCache.current;
        const query = cached ? `?known_report_id=${encodeURIComponent(cached.id)}` : '';
        const result = await api<Library>(`home/${query}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const latest = result.jobs.find((job) => job.status === 'complete');
        const report = result.report_unchanged && cached?.id === latest?.id ? cached : result.latest_report;
        if (latest && (!report || report.id !== latest.id)) throw new Error('โหลดรายงานล่าสุดไม่ครบ กรุณาลองอีกครั้ง');
        reportCache.current = report;
        setLibrary({ ...result, latest_report: report }); setLibraryError('');
        if (result.jobs.some((job) => activeStatuses.includes(job.status))) timer = window.setTimeout(load, 5000);
      } catch (failure) { if (!controller.signal.aborted) setLibraryError(errorMessage(failure)); }
    }
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [libraryVersion]);

  const latestJob = library?.jobs.find((job) => job.status === 'complete');
  const activeJob = library?.jobs.find((job) => activeStatuses.includes(job.status));
  const report = library?.latest_report;
  const sources = latestJob?.sources ?? [];
  const totalClips = sources.reduce((sum, source) => sum + source.clip_count, 0);
  const maxClips = Math.max(1, ...sources.map((source) => source.clip_count));
  const recommendations = useMemo(() => (report?.report ? reportRecommendations(report.report) : []), [report]);
  const range = report?.selection_date_range?.length === 2
    ? `${formatDay(report.selection_date_range[0])} – ${formatDay(report.selection_date_range[1])}` : undefined;
  const loading = !library && !libraryError;

  return <>
      <section className="home-wrap home-hero" aria-labelledby="home-title">
        <div className="home-hero__copy">
          <div className="eyebrow">LATEST REPORT · {range ?? (latestJob ? formatDate(latestJob.created_at) : 'ยังไม่มีรายงาน')}</div>
          <h1 id="home-title">ใครแรง ใครเด่น<br />{sources.length ? `${sources.length} แบรนด์` : 'ทุกแบรนด์'}ในหน้าเดียว</h1>
          <p className="home-hero__lead">สรุปเนื้อหาและคลิปวิดีโอของแต่ละแบรนด์ให้อ่านจบในไม่กี่นาที แล้วค่อยกดเข้าไปดูรายละเอียดต่อ</p>
          <div className="home-hero__actions">
            {latestJob ? <>
              <a className="btn btn--primary" href="#insight">อ่านข้อเสนอแนะหลัก</a>
              <a className="btn" href="#line">ดูการ์ดใน LINE</a>
              <Link className="btn" to={reportLink(latestJob.id)}>เปิดรายงานฉบับเต็ม</Link>
            </> : <Link className="btn btn--primary" to="/brand-summary">เลือกแบรนด์เพื่อสรุป</Link>}
          </div>
        </div>
        <div className="home-hero__art" aria-hidden="true">
          <div className="art-sun" /><div className="art-dots" /><div className="art-pink" /><div className="art-hill" />
          <div className="stamp">ร่างโดย AI<br />ตรวจก่อนใช้</div>
        </div>
      </section>

      <div className="home-ticker">
        <ul aria-label="ภาพรวมระบบ">
          {latestJob && <><li>{sources.length} แบรนด์</li><li>{totalClips} คลิปที่วิเคราะห์</li></>}
          {library && <li>โควตาสรุปรวมวันนี้ {library.quota.remaining}/{library.quota.limit}</li>}
          {library && <li>บอท {library.worker_online ? 'ออนไลน์' : 'ออฟไลน์'}</li>}
          {!library && <li>{libraryError ? 'โหลดข้อมูลไม่สำเร็จ' : 'กำลังโหลดข้อมูล'}</li>}
        </ul>
      </div>

      <div className="home-wrap">
        {libraryError && <div className="home-alert">
          <div className="alert alert--error" role="alert">{libraryError}</div>
          <p><button type="button" className="btn" onClick={() => setLibraryVersion((value) => value + 1)}>โหลดใหม่</button></p>
        </div>}
        {activeJob && <div className="home-alert alert alert--warn" role="status">
          กำลังสร้างบทวิเคราะห์รวม {brandNames(activeJob.sources)} · <Link to={reportLink(activeJob.id)}>ติดตามงาน</Link>
        </div>}
      </div>

      {loading && <div className="home-wrap home-section"><div className="empty" role="status">กำลังโหลดรายงานล่าสุด</div></div>}
      {library && !latestJob && <div className="home-wrap home-section">
        <div className="empty">
          <h2>ยังไม่มีบทวิเคราะห์รวมที่สำเร็จ</h2>
          <p style={{ marginTop: 12 }}>เลือก 2 แบรนด์ขึ้นไปในรอบเดียวกัน แล้วสร้างบทวิเคราะห์ใหม่ ระบบจะแสดงสรุปที่นี่เมื่อเสร็จ</p>
          <p style={{ marginTop: 20 }}><Link className="btn btn--primary" to="/brand-summary">เลือกแบรนด์เพื่อสรุป</Link></p>
        </div>
      </div>}

      {latestJob && <>
        <section className="home-wrap home-section" aria-labelledby="brands-title">
          <div className="home-section__head">
            <h2 id="brands-title">แบรนด์ในรายงานล่าสุด</h2>
            <span className="mono">ความครอบคลุมของข้อมูลแต่ละแบรนด์ ไม่ใช่คะแนนจัดอันดับ</span>
          </div>
          <div className="home-cards">
            {sources.map((source, index) => {
              const analyzedShare = source.clip_count ? Math.round((source.analyzed_clip_count / source.clip_count) * 100) : 0;
              return <article key={source.brand_id} className="card brand-card" data-tone={index % 3}>
                <div className="card__art" aria-hidden="true"><span className="a" /><span className="b" /><span className="c" /><div className="halftone" /></div>
                <div className="card__body">
                  <div className="brand-card__meta">
                    <span className="tag tag--top">BRAND {letter(index)}</span>
                    <span>
                      <span className="tag">{source.kind === 'saved_report' ? 'ใช้รายงานเดิม' : 'ใช้ข้อมูลคลิป'}</span>
                      {source.freshness === 'unverified' && <span className="tag tag--pink">ยังยืนยันความสดไม่ได้</span>}
                    </span>
                  </div>
                  <h3>{source.brand_name}</h3>
                  <div className="stat__num">{analyzedShare}%</div>
                  <p className="brand-card__note">คลิปที่มีบทวิเคราะห์ Gemini {source.analyzed_clip_count} จาก {source.clip_count} คลิป</p>
                  <div className="brand-card__bars">
                    <div className="brand-card__bar"><span>บทวิเคราะห์คลิป {analyzedShare}%</span>
                      <div className="bar" aria-hidden="true"><span style={{ width: `${analyzedShare}%` }} /></div></div>
                    <div className="brand-card__bar"><span>จำนวนคลิป {source.clip_count}</span>
                      <div className="bar" aria-hidden="true"><span style={{ width: `${Math.round((source.clip_count / maxClips) * 100)}%` }} /></div></div>
                  </div>
                </div>
              </article>;
            })}
          </div>
        </section>

        <div className="home-wrap home-split">
          <section id="insight" className="home-insight" aria-labelledby="insight-title">
            <h2 id="insight-title">สิ่งที่ทีมนำไปใช้ได้</h2>
            {report && (recommendations.length ? <ol className="home-tips">
              {recommendations.map((item, index) => <li key={index} className="home-tip">
                <span className="home-tip__num" aria-hidden="true">{index + 1}</span>
                <div>
                  <div className="home-tip__title">{item.title}</div>
                  {item.change && <div className="home-tip__text">สิ่งที่จะเปลี่ยน: {item.change}</div>}
                </div>
              </li>)}
            </ol> : <div className="empty">ไม่พบรายการข้อเสนอแนะที่ย่อได้ในรายงานฉบับนี้ <Link to={reportLink(report.id)}>เปิดรายงานฉบับเต็ม</Link></div>)}
          </section>

          <section id="line" className="home-line" aria-labelledby="line-title">
            <h2 id="line-title">การ์ดใน LINE</h2>
            {report?.report ? <LinePreview report={report.report} brandNames={sources.map((source) => source.brand_name)}
              reportId={latestJob.id} dateRange={range} /> : <div className="empty" role="status">กำลังโหลดตัวอย่างการ์ด</div>}
            <p style={{ marginTop: 16 }}>
              <span className={`tag ${latestJob.ready_to_share ? 'tag--sage' : 'tag--mustard'}`}>{latestJob.ready_to_share ? 'ตรวจแล้ว · พร้อมแชร์' : 'รอผู้ดูแลตรวจก่อนแชร์'}</span>
            </p>
          </section>
        </div>
      </>}

      {library && library.jobs.length > 0 && <section className="home-wrap home-history" aria-labelledby="history-title">
        <div className="home-section__head"><h2 id="history-title">ประวัติบทวิเคราะห์รวม</h2></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">สร้างเมื่อ</th><th scope="col">แบรนด์</th><th scope="col">สถานะ</th><th scope="col">รายงาน</th></tr></thead>
            <tbody>
              {library.jobs.slice(0, 5).map((job) => {
                const [label, tone] = statusTags[job.status] ?? [job.status, ''];
                return <tr key={job.id}>
                  <td className="mono">{formatDate(job.created_at)}</td>
                  <td>{brandNames(job.sources, 4)}</td>
                  <td><span className={`tag ${tone}`}>{label}</span>{job.ready_to_share && <span className="tag tag--sage">พร้อมแชร์</span>}</td>
                  <td><Link to={reportLink(job.id)}>เปิดรายงาน</Link></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 16 }}><Link className="btn" to="/brand-comparisons">เปิดคลังบทวิเคราะห์ทั้งหมด</Link></p>
      </section>}
  </>;
}
