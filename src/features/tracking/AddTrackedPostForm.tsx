import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link2 } from 'lucide-react';
import { api } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { CharCount } from '../../components/CharCount';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { errorMessage, formatDate } from '../../lib/presentation';
import { CompetitorClipPicker } from './CompetitorClipPicker';
import { linkProblem, needsAccount, type CompetitorClip, type SourceReport } from './tracking';
import { Select } from '../../components/Select';

type NewPost = {
  url: string; account: string; kolName: string; sourceClipId: string; baselineObservationId: string;
  sourceReportId: string; recommendation: string; adaptation: string;
};

export function AddTrackedPostForm({ initialReportId, busy, canSubmit, onCancel, onSubmit }: {
  initialReportId: string; busy: boolean; canSubmit: boolean; onCancel: () => void; onSubmit: (post: NewPost) => Promise<void>;
}) {
  const [url, setUrl] = useState('');
  const [account, setAccount] = useState('');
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
  const [linkChecked, setLinkChecked] = useState(false);
  const [adviceChecked, setAdviceChecked] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const adviceRef = useRef<HTMLTextAreaElement>(null);
  const linkError = linkProblem(url, selectedClip?.video_id);
  const adviceError = sourceReportId && !recommendation.trim() ? 'วางข้อแนะนำที่จะทดลองก่อน' : '';
  const showLinkError = linkChecked && !!linkError;
  const showAdviceError = adviceChecked && !!adviceError;

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const controller = new AbortController();
    api<{ reports: SourceReport[] }>('jsw/tracking/source-reports/', { signal: controller.signal })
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
    api<{ report: string }>(`jsw/tracking/source-reports/${sourceReportId}/`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setSourceReportDetail(result.report); })
      .catch((failure) => { if (!controller.signal.aborted) setReportsError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [sourceReportId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLinkChecked(true);
    setAdviceChecked(true);
    if (linkError) { inputRef.current?.focus(); return; }
    if (adviceError) { adviceRef.current?.focus(); return; }
    void onSubmit({ url, account: needsAccount(url) ? account : '', kolName, sourceClipId, baselineObservationId, sourceReportId, recommendation, adaptation });
  }

  return <section className={`${panelStyles} track-panel mb-6 p-5 shadow-sm sm:p-6`} aria-labelledby="add-post">
    <div className="mb-5">
      <h2 id="add-post" className="text-xl font-semibold">เพิ่มคลิปที่ต้องการติดตาม</h2>
      <p className="mt-1 text-sm leading-6 text-muted">ใช้ได้กับคลิปที่เปิดเป็นสาธารณะ ระบบเริ่มเก็บยอดให้เองหลังเพิ่มลิงก์</p>
    </div>
    <form noValidate onSubmit={submit} className="grid gap-5">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="tracking-link" className="text-sm font-semibold">1. ลิงก์โพสต์</label>
          <Button onClick={() => setShowClipPicker((open) => !open)}>
            {showClipPicker ? 'ซ่อนคลังคลิป' : 'เลือกจากข้อมูลแบรนด์'}
          </Button>
        </div>
        <input ref={inputRef} id="tracking-link" type="url" required maxLength={500} value={url}
          onChange={(event) => setUrl(event.target.value)} placeholder="วางลิงก์ TikTok, YouTube, Facebook หรือ Instagram"
          onBlur={() => { if (url.trim()) setLinkChecked(true); }} aria-invalid={showLinkError}
          aria-describedby="tracking-link-help" className={`${controlStyles} w-full`} />
        {/* The error takes the hint's place, so the buttons below do not move under a click. */}
        <p id="tracking-link-help" aria-live="polite"
          className={`text-sm ${showLinkError ? 'font-semibold text-error-ink' : 'text-muted'}`}>
          {showLinkError ? linkError : 'ใช้โพสต์สาธารณะของใครก็ได้ ยกเว้น Facebook ที่ใช้ได้เฉพาะโพสต์ของเพจเรา'}</p>
        {needsAccount(url) && <label htmlFor="tracking-account" className="grid gap-2 text-sm font-semibold">
          <span>ชื่อบัญชี Instagram เจ้าของโพสต์ <span className="font-normal text-muted">(เว้นว่างถ้าเป็นบัญชีของเรา)</span></span>
          <input id="tracking-account" value={account} maxLength={200} autoCapitalize="none" autoComplete="off" spellCheck={false}
            onChange={(event) => setAccount(event.target.value)} className={controlStyles} placeholder="เช่น @creator" />
          <span className="font-normal leading-5 text-muted">ลิงก์นี้ไม่ได้บอกชื่อบัญชี ใช้ได้กับบัญชีแบบ Business หรือ Creator และมียอดวิวเฉพาะ Reels</span>
        </label>}
        <label htmlFor="tracking-kol-name" className="grid gap-2 text-sm font-semibold">
          <span>ชื่อ KOL หรือช่อง <span className="font-normal text-muted">(ไม่บังคับ)</span></span>
          <input id="tracking-kol-name" value={kolName} maxLength={250}
            onChange={(event) => setKolName(event.target.value)} className={controlStyles}
            placeholder="เช่น มิ้นท์ รีวิว" />
          <span className="font-normal leading-5 text-muted">ใช้ชื่อเดิมทุกครั้ง เพื่อให้ระบบรวมยอดเฉลี่ยของคนเดียวกัน</span>
        </label>
        {selectedClip && <div className="rounded-lg bg-canvas p-3 text-xs leading-5">
          <p className="font-semibold">เลือกแล้ว: {selectedClip.brand} · {selectedClip.title || `คลิป ${selectedClip.video_id}`}</p>
          <p className="text-muted">ยอดที่เก็บ {formatDate(selectedClip.taken_at)} จะถูกเก็บไว้เทียบกับคลิปนี้ และไม่เปลี่ยนตามรอบเก็บใหม่</p>
          {selectedClip.tiktok_url
            ? <p className="text-muted">เติมลิงก์เต็มจากข้อมูลเดิมแล้ว</p>
            : <p className="text-muted">ข้อมูลเดิมมีเฉพาะรหัสคลิป {selectedClip.video_id} ให้วางลิงก์ TikTok แบบเต็มที่ตรงกับรหัสนี้</p>}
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
          <p className="text-sm font-semibold">2. เชื่อมรายงานแบรนด์ <span className="font-normal text-muted">(ไม่บังคับ)</span></p>
          <p className="mt-1 text-xs leading-5 text-muted">เชื่อมรายงานเพื่อบันทึกว่าคลิปนี้ทดลองข้อแนะนำข้อใด</p>
        </div>
        <label htmlFor="tracking-source-report" className="grid gap-2 text-sm font-semibold">
          รายงานอ้างอิง
          <Select id="tracking-source-report" value={sourceReportId}
            onChange={(event) => { setSourceReportId(event.target.value); setReportsError(''); setRecommendation(''); setAdaptation(''); setAdviceChecked(false); }}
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
            <textarea ref={adviceRef} id="tracking-recommendation" aria-invalid={showAdviceError} aria-describedby="tracking-recommendation-help" value={recommendation} required maxLength={10000}
              onChange={(event) => setRecommendation(event.target.value)} rows={3}
              className={`${controlStyles} w-full`} placeholder="คัดลอกข้อแนะนำที่ทีมเลือกนำไปทดลองจากรายงาน" />
            <CharCount value={recommendation} max={10000} />
            <span id="tracking-recommendation-help" aria-live="polite"
              className={`leading-5 ${showAdviceError ? 'text-error-ink' : 'font-normal text-muted'}`}>
              {showAdviceError ? adviceError : 'คัดลอกข้อความจากรายงานด้านล่างมาวาง'}</span>
          </label>
          <label htmlFor="tracking-adaptation" className="grid gap-2 text-sm font-semibold">
            <span>สิ่งที่ทีมปรับหรือทดลอง <span className="font-normal text-muted">(ไม่บังคับ)</span></span>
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
