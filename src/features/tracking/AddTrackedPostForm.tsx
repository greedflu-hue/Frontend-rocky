import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link2 } from 'lucide-react';
import { api } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { CharCount } from '../../components/CharCount';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { errorMessage, formatDate } from '../../lib/presentation';
import { CompetitorClipPicker } from './CompetitorClipPicker';
import type { CompetitorClip, SourceReport } from './tracking';
import { Select } from '../../components/Select';

type NewPost = {
  url: string; kolName: string; sourceClipId: string; baselineObservationId: string;
  sourceReportId: string; recommendation: string; adaptation: string;
};

export function AddTrackedPostForm({ initialReportId, busy, canSubmit, onCancel, onSubmit }: {
  initialReportId: string; busy: boolean; canSubmit: boolean; onCancel: () => void; onSubmit: (post: NewPost) => Promise<void>;
}) {
  const [url, setUrl] = useState('');
  const [kolName, setKolName] = useState('');
  const [sourceClipId, setSourceClipId] = useState('');
  const [baselineObservationId, setBaselineObservationId] = useState('');
  const [selectedClip, setSelectedClip] = useState<CompetitorClip | null>(null);
  const [showClipPicker, setShowClipPicker] = useState(false);
  const [reports, setReports] = useState<SourceReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState('');
  const [sourceReportId, setSourceReportId] = useState(initialReportId);
  const [sourceReportDetail, setSourceReportDetail] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [recommendation, setRecommendation] = useState('');
  const [adaptation, setAdaptation] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const controller = new AbortController();
    api<{ reports: SourceReport[] }>('tracking/source-reports/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setReports(result.reports); })
      .catch((failure) => { if (!controller.signal.aborted) setReportsError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setReportsLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setSourceReportDetail('');
    if (!sourceReportId) {
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    api<{ report: string }>(`tracking/source-reports/${sourceReportId}/`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setSourceReportDetail(result.report); })
      .catch((failure) => { if (!controller.signal.aborted) setReportsError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [sourceReportId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit({ url, kolName, sourceClipId, baselineObservationId, sourceReportId, recommendation, adaptation });
  }

  return <section className={`${panelStyles} track-panel mb-6 p-5 shadow-sm sm:p-6`} aria-labelledby="add-post">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold tracking-[.12em] text-link">เริ่มติดตามคลิปใหม่</p>
        <h2 id="add-post" className="mt-1 text-xl font-semibold">เพิ่มโพสต์ที่ต้องการติดตาม</h2>
        <p className="mt-1 text-sm leading-6 text-muted">เพิ่มลิงก์โพสต์สาธารณะที่คุณมีสิทธิ์ติดตาม แล้วเลือกเชื่อมรายงานได้</p>
      </div>
      <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-muted">ใช้ลิงก์เต็ม · ไม่รองรับลิงก์ย่อ</span>
    </div>
    <form onSubmit={submit} className="grid gap-5">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="tracking-link" className="text-sm font-semibold">1. ลิงก์โพสต์ TikTok</label>
          <Button onClick={() => setShowClipPicker((open) => !open)}>
            {showClipPicker ? 'ซ่อนคลังคลิป' : 'เลือกจากข้อมูลแบรนด์'}
          </Button>
        </div>
        <input ref={inputRef} id="tracking-link" type="url" required maxLength={500} value={url}
          onChange={(event) => setUrl(event.target.value)} placeholder="https://www.tiktok.com/@creator/video/..."
          className={`${controlStyles} w-full`} />
        <label htmlFor="tracking-kol-name" className="grid gap-2 text-sm font-semibold">
          ชื่อ KOL / ช่องที่เผยแพร่ <span className="font-normal text-muted">ไม่บังคับ</span>
          <input id="tracking-kol-name" value={kolName} maxLength={250}
            onChange={(event) => setKolName(event.target.value)} className={controlStyles}
            placeholder="เช่น ชื่อ KOL หรือช่องแบรนด์ที่ต้องการจัดกลุ่ม" />
          <span className="font-normal leading-5 text-muted">ใช้ค้นหาและเปรียบเทียบ performance; ตัวเลขจะเก็บอัตโนมัติเมื่อ worker ทำงาน</span>
        </label>
        {selectedClip && <div className="rounded-lg bg-canvas p-3 text-xs leading-5">
          <p className="font-semibold">เลือกแล้ว: {selectedClip.brand} · {selectedClip.title || `คลิป ${selectedClip.video_id}`}</p>
          <p className="text-muted">ยอดที่เก็บ {formatDate(selectedClip.taken_at)} จะถูกบันทึกเป็น baseline คงที่ ไม่เปลี่ยนตามรอบเก็บใหม่</p>
          {selectedClip.tiktok_url
            ? <p className="text-muted">เติมลิงก์เต็มจากข้อมูลเดิมแล้ว</p>
            : <p className="text-muted">ข้อมูลเดิมมีเฉพาะรหัสคลิป {selectedClip.video_id}; วางลิงก์ TikTok แบบเต็มที่ตรงกับรหัสนี้</p>}
          <button type="button" className="mt-1 font-semibold text-link hover:underline"
            onClick={() => { setSelectedClip(null); setSourceClipId(''); setBaselineObservationId(''); }}>ยกเลิกการเลือก</button>
        </div>}
        {showClipPicker && <CompetitorClipPicker
          onClose={() => setShowClipPicker(false)}
          onChoose={(clip) => {
            setSelectedClip(clip);
            setSourceClipId(String(clip.clip_id));
            setBaselineObservationId(String(clip.observation_id));
            setUrl(clip.tiktok_url);
            setShowClipPicker(false);
          }} />}
      </div>

      <div className="grid gap-4 rounded-xl border border-line bg-canvas/70 p-4">
        <div>
          <p className="text-sm font-semibold">2. เชื่อมรายงานแบรนด์ <span className="font-normal text-muted">ไม่บังคับ</span></p>
          <p className="mt-1 text-xs leading-5 text-muted">เชื่อมรายงานเพื่อบันทึกว่าคลิปนี้ทดลองข้อแนะนำข้อใด</p>
        </div>
        <label htmlFor="tracking-source-report" className="grid gap-2 text-sm font-semibold">
          รายงานอ้างอิง
          <Select id="tracking-source-report" value={sourceReportId}
            onChange={(event) => { setSourceReportId(event.target.value); setReportsError(''); setRecommendation(''); setAdaptation(''); }}
            className={controlStyles} disabled={reportsLoading}>
            <option value="">{reportsLoading ? 'กำลังโหลดรายงาน…' : 'ไม่เชื่อมรายงาน'}</option>
            {reports.map((report) => <option key={report.id} value={report.id}>
              {report.brand_name} · {formatDate(report.created_at)}
            </option>)}
          </Select>
        </label>
        {!reportsLoading && !reportsError && reports.length === 0 && <p className="text-xs text-muted">ยังไม่มีรายงานแบรนด์ที่เสร็จสมบูรณ์ให้เลือก</p>}
        {reportsError && <Alert>โหลดรายงานอ้างอิงไม่สำเร็จ: {reportsError}</Alert>}

        {sourceReportId && <>
          <label htmlFor="tracking-recommendation" className="grid gap-2 text-sm font-semibold">
            3. ข้อแนะนำที่จะทดลอง
            <textarea id="tracking-recommendation" value={recommendation} required maxLength={10000}
              onChange={(event) => setRecommendation(event.target.value)} rows={3}
              className={`${controlStyles} w-full`} placeholder="คัดลอกข้อแนะนำที่ทีมเลือกนำไปทดลองจากรายงาน" />
            <CharCount value={recommendation} max={10000} />
            <span className="font-normal leading-5 text-muted">ขณะนี้ยังต้องคัดลอกข้อความจากรายงานเอง; ระบบยังไม่มีรายการข้อแนะนำให้เลือกเป็นข้อ</span>
          </label>
          <label htmlFor="tracking-adaptation" className="grid gap-2 text-sm font-semibold">
            สิ่งที่ทีมปรับหรือทดลอง <span className="font-normal text-muted">ไม่บังคับ</span>
            <textarea id="tracking-adaptation" value={adaptation} maxLength={10000}
              onChange={(event) => setAdaptation(event.target.value)} rows={2}
              className={`${controlStyles} w-full`} placeholder="เช่น ปรับช่วงเปิดคลิปให้สั้นลง" />
            <CharCount value={adaptation} max={10000} />
          </label>
          <details className="text-sm" open={!!initialReportId}>
            <summary className="cursor-pointer font-semibold text-link">ดูรายงานต้นฉบับ</summary>
            <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-paper p-3 font-sans text-xs leading-5 whitespace-pre-wrap wrap-anywhere">
              {detailLoading ? 'กำลังโหลดรายงาน…' : sourceReportDetail}
            </pre>
          </details>
        </>}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button disabled={busy} onClick={onCancel}>ยกเลิก</Button>
        <Button type="submit" variant="primary" disabled={busy || !canSubmit} aria-busy={busy}>
          <Link2 aria-hidden="true" className="h-4 w-4" /> เพิ่มและเริ่มติดตาม
        </Button>
      </div>
    </form>
  </section>;
}
