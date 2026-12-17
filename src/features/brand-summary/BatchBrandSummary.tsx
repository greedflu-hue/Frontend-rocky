import { AlertCircle, CheckCircle2, Clock3, FileText, LoaderCircle, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { api, post, type BrandSummaryBrand, type BrandSummaryPreview, type BrandSummaryStatus } from '../../api';
import { Notice } from '../../components/RetroNotice';
import { useConfirm } from '../../components/useConfirm';
import { isActiveJob } from '../../lib/jobStatus';
import { errorMessage } from '../../lib/presentation';
import { RockIllustration } from './RockIllustration';
import { SummaryModelSelector } from './SummaryModelSelector';

type BatchJob = { brand_id: number; created: boolean; job: NonNullable<BrandSummaryStatus['job']> };
type Check = {
  brand: BrandSummaryBrand;
  phase: 'checking' | 'ready' | 'skipped' | 'error';
  message: string;
  preview?: BrandSummaryPreview;
  requestId?: string;
  job?: BatchJob['job'];
  savedReport?: boolean;
  pollError?: string;
};
type ReadyCheck = Check & { preview: BrandSummaryPreview; requestId: string };

const labels: Record<string, string> = {
  queued: 'รอคิว', running: 'กำลังสรุป', complete: 'สำเร็จ', failed: 'ไม่สำเร็จ', changed: 'สถานะเปลี่ยน',
};

async function withTimeout<T>(parent: AbortSignal, request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  parent.addEventListener('abort', abort, { once: true });
  if (parent.aborted) abort();
  let timedOut = false;
  const timer = window.setTimeout(() => { timedOut = true; controller.abort(); }, 30000);
  try {
    return await request(controller.signal);
  } catch (error) {
    if (timedOut && !parent.aborted) throw new Error('หมดเวลาติดต่อเซิร์ฟเวอร์');
    throw error;
  } finally {
    window.clearTimeout(timer);
    parent.removeEventListener('abort', abort);
  }
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'checking' || status === 'running') return <LoaderCircle aria-hidden="true" className="ico ico-wait ico-spin" />;
  if (status === 'complete' || status === 'ready' || status === 'saved') return <CheckCircle2 aria-hidden="true" className="ico ico-ok" />;
  if (status === 'failed' || status === 'error') return <XCircle aria-hidden="true" className="ico ico-err" />;
  if (status === 'queued') return <Clock3 aria-hidden="true" className="ico ico-wait" />;
  return <AlertCircle aria-hidden="true" className="ico ico-wait" />;
}

function JobWatcher({ runId, brandId, job, setChecks, onAvailable }: {
  runId: string;
  brandId: number;
  job: BatchJob['job'];
  setChecks: Dispatch<SetStateAction<Check[]>>;
  onAvailable: (ids: number[]) => void;
}) {
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const result = await withTimeout(controller.signal, (signal) =>
          api<BrandSummaryStatus>(`brand-summary/runs/${runId}/brands/${brandId}/status/`, { signal }));
        if (controller.signal.aborted) return;
        const latest = result.job?.id === job.id ? result.job : {
          ...job, status: 'changed', message: 'งานล่าสุดเปลี่ยนแล้ว โปรดเปิดแบรนด์เพื่อตรวจสอบ',
        };
        setChecks((current) => current.map((entry) => entry.brand.id === brandId && entry.job?.id === job.id
          ? { ...entry, job: latest, savedReport: !!result.saved_report, pollError: undefined } : entry));
        if (result.saved_report) onAvailable([brandId]);
        if (!isActiveJob(latest.status)) return;
      } catch (error) {
        if (controller.signal.aborted) return;
        setChecks((current) => current.map((entry) => entry.brand.id === brandId && entry.job?.id === job.id
          ? { ...entry, pollError: `อัปเดตสถานะไม่สำเร็จ: ${errorMessage(error)} · จะลองตรวจอีกครั้ง` } : entry));
      }
      timer = window.setTimeout(() => void poll(), 5000);
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [runId, brandId, job.id]);
  return null;
}

export function BatchBrandSummary({ runId, model, models, modelsError, onModelChange, onModelsRetry, brands, busy, setBusy, onSubmitted, onAvailable, onOpenBrand, onViewReport }: {
  runId: string;
  model: string;
  models: string[] | undefined;
  modelsError: string;
  onModelChange: (model: string) => void;
  onModelsRetry: () => void;
  brands: BrandSummaryBrand[];
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onSubmitted: () => void;
  onAvailable: (ids: number[]) => void;
  onOpenBrand: (id: number) => void;
  onViewReport: (id: number) => void;
}) {
  const [checks, setChecks] = useState<Check[]>(() => brands.map((brand) => ({ brand, phase: 'checking', message: 'กำลังตรวจข้อมูล' })));
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState('');
  const [ask, confirmDialog] = useConfirm();
  useEffect(() => {
    if (!model || brands.length > 50) return;
    const controller = new AbortController();
    setActionError('');
    setChecks(brands.map((brand) => ({ brand, phase: 'checking', message: 'กำลังตรวจข้อมูล' })));
    for (const brand of brands) {
      void withTimeout(controller.signal, async (signal): Promise<Check> => {
        const prefix = `brand-summary/runs/${runId}/brands/${brand.id}/`;
        const [preview, status] = await Promise.all([
          api<BrandSummaryPreview>(prefix + 'preview/?' + new URLSearchParams({ model }), { signal }),
          api<BrandSummaryStatus>(prefix + 'status/', { signal }),
        ]);
        if (status.job && isActiveJob(status.job.status)) {
          return { brand, phase: 'skipped', message: 'มีงานกำลังดำเนินการ', job: status.job, savedReport: !!status.saved_report };
        }
        if (status.saved_report) return { brand, phase: 'skipped', message: 'มีรายงานแล้ว', savedReport: true };
        if (preview.run_active) return { brand, phase: 'skipped', message: 'รอบยังทำงานอยู่' };
        return { brand, phase: 'ready', preview, requestId: crypto.randomUUID(),
          message: status.job?.status === 'failed' ? `งานก่อนหน้าไม่สำเร็จ: ${status.job.message || 'โปรดตรวจรายละเอียด'} · พร้อมส่งใหม่` : 'พร้อมส่ง' };
      }).then((result) => {
        if (!controller.signal.aborted) {
          setChecks((current) => current.map((item) => item.brand.id === brand.id ? result : item));
          if (result.savedReport) onAvailable([brand.id]);
        }
      }).catch((error) => {
        if (!controller.signal.aborted) setChecks((current) => current.map((item) => item.brand.id === brand.id
          ? { brand, phase: 'error', message: `ตรวจข้อมูลไม่สำเร็จ: ${errorMessage(error)}` } : item));
      });
    }
    return () => controller.abort();
  }, [runId, model, attempt]);

  function askSubmit() {
    const ready = checks.filter((item): item is ReadyCheck => item.phase === 'ready' && !!item.preview && !!item.requestId);
    if (!ready.length || checks.some((item) => item.phase === 'checking') || ready.some((item) => item.preview.model !== model)) return;
    const names = ready.map((item) => item.brand.name).join(', ');
    ask({
      title: `สร้างสรุป ${ready.length} แบรนด์?`,
      description: `ส่งข้อมูล ${names} ไปยัง Gemini รุ่น ${model} สูงสุด ${ready.length} คำขอ (output รวม thinking สูงสุด ${ready[0].preview.max_output_tokens.toLocaleString()} tokens ต่อคำขอ) อาจมีค่าใช้จ่าย`,
      confirmLabel: 'ยืนยันสร้าง', onConfirm: () => void submit(ready),
    });
  }

  async function submit(ready: ReadyCheck[]) {
    setBusy(true);
    setActionError('');
    try {
      const response = await post<{ jobs: BatchJob[] }>(`brand-summary/runs/${runId}/batch-start/`, {
        confirm: true,
        items: ready.map((item) => ({
          brand_id: item.brand.id, request_id: item.requestId, fingerprint: item.preview.fingerprint, model: item.preview.model,
        })),
      });
      setChecks((current) => current.map((item) => {
        const result = response.jobs.find((job) => job.brand_id === item.brand.id);
        return result ? { ...item, phase: 'skipped', job: result.job, savedReport: result.job.status === 'complete' || item.savedReport,
          message: result.created ? 'ส่งแล้ว' : 'งานที่มีอยู่' } : item;
      }));
      onAvailable(response.jobs.filter((entry) => entry.job.status === 'complete').map((entry) => entry.brand_id));
      onSubmitted();
    } catch (error) {
      setActionError(`ส่งงานไม่สำเร็จหรือยังยืนยันผลไม่ได้: ${errorMessage(error)} การลองส่งซ้ำจะใช้รหัสเดิม; หากข้อมูลเปลี่ยนให้ตรวจใหม่`);
    } finally {
      setBusy(false);
    }
  }

  const checking = checks.filter((item) => item.phase === 'checking').length;
  const modelChanged = checks.some((item) => item.phase === 'ready' && item.preview?.model !== model);
  const readyCount = checks.filter((item) => item.phase === 'ready').length;
  const tracked = checks.filter((item) => item.job);
  const completed = tracked.filter((item) => item.job?.status === 'complete').length;
  const failed = tracked.filter((item) => item.job?.status === 'failed').length;
  const finished = completed + failed;
  const active = tracked.filter((item) => item.job && isActiveJob(item.job.status)).length;
  return <section className="sum-embed" aria-labelledby="batch-heading">
    {confirmDialog}
    {checks.map((item) => item.job && isActiveJob(item.job.status) &&
      <JobWatcher key={`${item.brand.id}:${item.job.id}`} runId={runId} brandId={item.brand.id}
        job={item.job} setChecks={setChecks} onAvailable={onAvailable} />)}
    <div className="sum-embed__head">
      <div>
        <h3 id="batch-heading">สรุปรายแบรนด์ที่เลือก <span className="mono sum-muted" style={{ fontSize: '.85rem' }}>· {brands.length} แบรนด์ที่เลือก</span></h3>
        <p className="sum-muted">สร้างรายงานแยกแบรนด์ ไม่ใช่สรุปรวมข้ามแบรนด์ · ตรวจข้อมูลโดยไม่เรียก Gemini และส่งจริงเมื่อยืนยันเท่านั้น</p>
      </div>
      <button type="button" className="btn" disabled={busy || !model || checking > 0 || brands.length > 50} onClick={() => setAttempt((value) => value + 1)}>
        <RefreshCw aria-hidden="true" size={16} />&nbsp;ตรวจข้อมูลใหม่
      </button>
    </div>
    <div className="sum-box">
      <SummaryModelSelector models={models} model={model} error={modelsError}
        disabled={busy || tracked.length > 0 || !!actionError} onChange={onModelChange} onRetry={onModelsRetry} />
      {tracked.length > 0 && <p className="mono" style={{ fontSize: '.875rem' }}>เปลี่ยนโมเดลไม่ได้ขณะติดตามงานชุดนี้</p>}
    </div>
    {brands.length > 50 && <Notice>เลือกได้ไม่เกิน 50 แบรนด์ต่อครั้ง</Notice>}
    {actionError && <Notice>{actionError}</Notice>}
    {tracked.length > 0 && <div className="sum-box sum-progress">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, fontWeight: 600 }}>
        <span>ความคืบหน้าคิว</span><span>{finished} / {tracked.length} งานสิ้นสุด</span>
      </div>
      <div>
        {active > 0 && <div className="sum-progress__scene" aria-hidden="true">
          <div className="sum-progress__track">
            <div className="sum-progress__rock"><RockIllustration /></div>
          </div>
        </div>}
        <div className="bar" role="progressbar" aria-label="จำนวนงานที่สิ้นสุด" aria-valuemin={0} aria-valuemax={tracked.length} aria-valuenow={finished}>
          <span style={{ width: `${finished / tracked.length * 100}%` }} />
        </div>
      </div>
      <p className="mono" style={{ fontSize: '.875rem' }}>สำเร็จ {completed} · ไม่สำเร็จ {failed} · แถบแสดงจำนวนงานที่สิ้นสุด ไม่ใช่เปอร์เซ็นต์ของแต่ละงาน</p>
      <p className="mono" style={{ fontSize: '.875rem' }}>Worker ทำทีละแบรนด์ และพักอย่างน้อย 15 วินาทีระหว่างงาน</p>
    </div>}
    {model && brands.length <= 50 && <ul className="sum-checks">
      {checks.map((item) => {
        const state = item.job?.status || (item.savedReport ? 'saved' : item.phase);
        return <li key={item.brand.id}>
          <StatusIcon status={state} />
          <div className="grow">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 10px' }}>
              <strong>{item.brand.name}</strong>
              <span className="tag">{item.job ? (labels[state] || state) : item.message}</span>
            </div>
            {item.job?.message && <span className="sum-muted" style={{ overflowWrap: 'anywhere' }}>{item.job.message}</span>}
            {item.pollError && <Notice tone="warn">{item.pollError}</Notice>}
            {item.phase === 'ready' && item.preview && <span className="mono" style={{ fontSize: '.875rem' }}>
              {item.preview.clip_count} คลิป · วิเคราะห์แล้ว {item.preview.analyzed_clip_count} · {!!item.preview.team_result_count && `ผลทดลองของทีม ${item.preview.team_result_count} คลิป · `}{item.preview.model} · output รวม thinking สูงสุด {item.preview.max_output_tokens.toLocaleString()} tokens
            </span>}
            {item.preview?.warnings.map((warning) => <span className="mono" style={{ fontSize: '.875rem' }} key={warning}>{warning}</span>)}
          </div>
          {(item.savedReport || item.job) && <button type="button" className="btn" disabled={busy} onClick={() => item.savedReport ? onViewReport(item.brand.id) : onOpenBrand(item.brand.id)}>
            {item.savedReport && <FileText aria-hidden="true" size={16} />}
            {item.savedReport ? <>&nbsp;ดูรายงาน</> : 'ดูรายละเอียด'}
          </button>}
        </li>;
      })}
    </ul>}
    {model && <div className="cmp-actions" style={{ marginTop: 0 }}>
      {(readyCount > 0 || checking > 0) && <button type="button" className="btn btn--primary" disabled={busy || checking > 0 || modelChanged || readyCount === 0 || brands.length > 50} aria-busy={busy} onClick={askSubmit}>
        {busy ? 'กำลังส่งงาน' : `ยืนยันสรุป ${readyCount} แบรนด์`}
      </button>}
      <p className="sum-muted">{checking > 0 ? `กำลังตรวจ ${checking} แบรนด์ที่เหลือ`
        : readyCount > 0 ? `พร้อมส่ง ${readyCount} แบรนด์ · ข้ามแบรนด์ที่มีรายงานหรืองานค้าง`
        : active > 0 ? 'อัปเดตสถานะงานอัตโนมัติ' : 'ไม่มีแบรนด์ที่พร้อมส่ง · ตรวจรายละเอียดในแต่ละรายการได้'}</p>
    </div>}
  </section>;
}
