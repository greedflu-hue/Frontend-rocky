import { ArrowLeft, RefreshCw, Star } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post, type ComparisonJob, type ComparisonPreview, type ComparisonQuota, type ComparisonSource } from '../api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Notice } from '../components/RetroNotice';
import { ComparisonProgress } from '../features/brand-summary/ComparisonProgress';
import { LinePreview } from '../features/brand-summary/LinePreview';
import { LineDeliveryPanel } from '../features/brand-summary/LineDeliveryPanel';
import { SummaryModelSelector } from '../features/brand-summary/SummaryModelSelector';
import { comparisonShareUrl, lineCopyText, lineDraft, lineFlexMessage, selectedReportIds } from '../features/brand-summary/reportText';
import { reducedMotion } from '../lib/motion';
import { errorMessage, formatDate, formatDay } from '../lib/presentation';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';

const BrandSummaryReport = lazy(() => import('../features/brand-summary/BrandSummaryReport')
  .then((module) => ({ default: module.BrandSummaryReport })));
const activeStatuses = ['queued', 'running'];
const statusNames: Record<string, string> = { queued: 'รอ worker', running: 'กำลังวิเคราะห์', complete: 'สำเร็จ', failed: 'ไม่สำเร็จ' };
const statusTones: Record<string, string> = { complete: 'tag--sage', queued: 'tag--mustard', running: 'tag--mustard', failed: 'tag--pink' };
const sourceLabel = (source: ComparisonSource) => source.kind === 'saved_report' ? 'รายงานเดิม + ตัวเลขคลิป' : 'ข้อมูลคลิป';
const brandList = (sources: ComparisonSource[]) => sources.map((source) => source.brand_name).join(' · ');

export function ComparisonPage({ operator }: { operator: boolean }) {
  const [params, setParams] = useSearchParams();
  const runId = params.get('run') || '';
  const idsValue = params.get('brands');
  const reportId = params.get('report');
  const selection = useMemo(() => {
    try { return { ids: selectedReportIds(idsValue, null), error: '' }; }
    catch (error) { return { ids: [], error: errorMessage(error) }; }
  }, [idsValue]);
  const [model, setModel] = useState('');
  const [models, setModels] = useState<string[]>();
  const [modelsError, setModelsError] = useState('');
  const [modelsVersion, setModelsVersion] = useState(0);
  const [preview, setPreview] = useState<ComparisonPreview>();
  const [preparing, setPreparing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listing, setListing] = useState<{ jobs: ComparisonJob[]; has_next: boolean; quota: ComparisonQuota }>();
  const [listError, setListError] = useState('');
  const [page, setPage] = useState(1);
  const [listVersion, setListVersion] = useState(0);
  const [detail, setDetail] = useState<ComparisonJob>();
  const [detailError, setDetailError] = useState('');
  const [detailVersion, setDetailVersion] = useState(0);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [confirmation, setConfirmation] = useState<{
    title: string; description: string; confirmLabel: string; onConfirm: () => void;
  }>();
  const requestId = useRef<string | undefined>(undefined);
  const preparation = useRef<AbortController | undefined>(undefined);
  const reportCache = useRef(new Map<string, ComparisonJob>());
  const reportSection = useRef<HTMLElement>(null);
  const scrollToReport = useRef(false);
  const starring = useRef(false);
  const validSelection = !!runId && selection.ids.length >= 2 && !selection.error;
  const current = detail?.id === reportId ? detail : undefined;
  const currentPreview = preview?.run_id === runId && preview.model === model
    && preview.brand_ids.join(',') === [...selection.ids].sort((a, b) => a - b).join(',') ? preview : undefined;

  useEffect(() => {
    setPreview(undefined); setPreparing(false); setActionError(''); requestId.current = undefined;
    return () => preparation.current?.abort();
  }, [runId, idsValue, model]);

  useEffect(() => {
    if (!operator || !validSelection) return;
    const controller = new AbortController();
    setModelsError('');
    api<{ models: string[]; default: string }>('brand-summary/models/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) { setModels(result.models); setModel(result.default); } })
      .catch((error) => { if (!controller.signal.aborted) setModelsError(errorMessage(error)); });
    return () => controller.abort();
  }, [operator, validSelection, modelsVersion]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function load() {
      try {
        const result = await api<NonNullable<typeof listing>>(`brand-comparisons/jobs/?page=${page}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setListing(result); setListError('');
        if (result.jobs.some((job) => activeStatuses.includes(job.status))) timer = window.setTimeout(load, 5000);
      } catch (error) { if (!controller.signal.aborted) setListError(errorMessage(error)); }
    }
    setListing(undefined); void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [page, listVersion]);

  useEffect(() => {
    if (!reportId) return;
    const controller = new AbortController();
    let timer: number;
    let keepPolling = !!current && activeStatuses.includes(current.status);
    async function load() {
      try {
        const job = await api<ComparisonJob>(`brand-comparisons/jobs/${reportId}/`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (job.report) reportCache.current.set(job.id, job);
        setDetail(job); setDetailError('');
        keepPolling = activeStatuses.includes(job.status);
        if (keepPolling) timer = window.setTimeout(load, 5000);
      } catch (error) {
        if (!controller.signal.aborted) {
          setDetailError(`ตรวจสถานะไม่สำเร็จ: ${errorMessage(error)}${keepPolling ? ' · จะลองใหม่อัตโนมัติ' : ''}`);
          if (keepPolling) timer = window.setTimeout(load, 5000);
        }
      }
    }
    setDetailError(''); setCopyMessage(''); setReviewError(''); void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [reportId, detailVersion]);

  useEffect(() => {
    if ((!current && !detailError) || !scrollToReport.current) return;
    scrollToReport.current = false;
    scrollReportIntoView();
  }, [current, detailError]);

  function scrollReportIntoView() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = reportSection.current?.querySelector('.cmp-wait') ?? reportSection.current;
    target?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function requestReportScroll(id: string) {
    if (current?.id === id && reportSection.current) scrollReportIntoView();
    else scrollToReport.current = true;
  }

  function openReport(job: ComparisonJob) {
    const cached = reportCache.current.get(job.id);
    if (job.report) reportCache.current.set(job.id, job);
    requestReportScroll(job.id);
    setDetail(cached && !job.report ? { ...cached, ...job, report: cached.report } : job);
    const next = new URLSearchParams(params); next.set('report', job.id); setParams(next);
  }

  async function check() {
    preparation.current?.abort();
    const controller = new AbortController(); preparation.current = controller;
    setPreparing(true); setActionError(''); setPreview(undefined);
    try {
      const result = await api<ComparisonPreview>(`brand-comparisons/runs/${runId}/preview/`, {
        method: 'POST', body: JSON.stringify({ brand_ids: selection.ids, model }), signal: controller.signal,
      });
      if (!controller.signal.aborted) { setPreview(result); requestId.current = crypto.randomUUID(); }
    } catch (error) { if (!controller.signal.aborted) setActionError(errorMessage(error)); }
    finally { if (!controller.signal.aborted) setPreparing(false); }
  }

  async function start() {
    if (!currentPreview || !operator || busy) return;
    setBusy(true); setActionError('');
    try {
      requestId.current ??= crypto.randomUUID();
      const job = await post<ComparisonJob>(`brand-comparisons/runs/${runId}/start/`, {
        brand_ids: selection.ids, model, fingerprint: currentPreview.fingerprint, request_id: requestId.current, confirm: true,
      });
      openReport(job); setListVersion((value) => value + 1);
    } catch (error) {
      setActionError(`ส่งงานไม่สำเร็จหรือยังยืนยันผลไม่ได้: ${errorMessage(error)} · ลองส่งซ้ำด้วยรหัสเดิมได้ หรือตรวจคลังรายงานก่อน`);
    } finally { setBusy(false); }
  }

  function showFavorite(id: string, favorite: boolean) {
    const apply = (job: ComparisonJob) => job.id === id ? { ...job, favorite } : job;
    const cached = reportCache.current.get(id);
    if (cached) reportCache.current.set(id, apply(cached));
    setDetail((job) => job && apply(job));
    setListing((list) => list && { ...list, jobs: list.jobs.map(apply) });
  }

  /** The star changes at once and goes back if the server refuses. */
  async function toggleFavorite(star: SVGElement | null) {
    if (!current || starring.current) return;
    const { id, favorite } = current;
    starring.current = true; setReviewError(''); setCopyMessage('');
    showFavorite(id, !favorite);
    if (!favorite && !reducedMotion()) star?.animate([{ scale: 1 }, { scale: 1.4 }, { scale: 1 }], { duration: 260, easing: 'ease-out' });
    try { await post<ComparisonJob>(`brand-comparisons/jobs/${id}/review/`, { favorite: !favorite }); }
    catch (error) { showFavorite(id, favorite); setReviewError(`บันทึกรายการโปรดไม่สำเร็จ: ${errorMessage(error)}`); }
    finally { starring.current = false; }
  }

  async function markReady() {
    if (!current) return;
    setBusy(true); setReviewError(''); setCopyMessage('');
    try {
      const job = await post<ComparisonJob>(`brand-comparisons/jobs/${current.id}/review/`, { ready_to_share: !current.ready_to_share });
      if (job.report) reportCache.current.set(job.id, job);
      setDetail((existing) => existing?.id === job.id ? job : existing); setListVersion((value) => value + 1);
    } catch (error) { setReviewError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!current || busy) return;
    setBusy(true); setReviewError('');
    try {
      await post(`brand-comparisons/jobs/${current.id}/cancel/`, { confirm: true });
      setDetailVersion((value) => value + 1); setListVersion((value) => value + 1);
    } catch (error) { setReviewError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  async function remove(job: ComparisonJob) {
    if (busy) return;
    setBusy(true); setReviewError(''); setListError('');
    try {
      await api(`brand-comparisons/jobs/${job.id}/delete/`, { method: 'DELETE', body: JSON.stringify({ confirm: true }) });
      reportCache.current.delete(job.id);
      setDetail((existing) => existing?.id === job.id ? undefined : existing);
      setParams((previous) => {
        const next = new URLSearchParams(previous);
        if (next.get('report') === job.id) next.delete('report');
        return next;
      });
      setPreview(undefined); requestId.current = undefined;
      setListVersion((value) => value + 1);
    } catch (error) {
      const message = `ลบรายงานไม่สำเร็จ: ${errorMessage(error)}`;
      if (job.id === reportId) setReviewError(message);
      else setListError(message);
    } finally { setBusy(false); }
  }

  function confirmStart() {
    if (!currentPreview || !operator || busy) return;
    setConfirmation({
      title: 'ยืนยันสร้างบทวิเคราะห์รวม',
      description: `ยืนยันส่งข้อมูล ${selection.ids.length} แบรนด์ไป Gemini รุ่น ${model} ในงานเดียว ใช้โควตางานรวม 1 หน่วย ไม่คิดตามจำนวนแบรนด์ (output รวม thinking สูงสุด ${currentPreview.max_output_tokens.toLocaleString()} tokens) ซึ่งมีค่าใช้จ่าย? จะไม่สร้างรายงานเดี่ยวให้แบรนด์ที่ขาด${currentPreview.quota.remaining === 1 ? ' · นี่คือโควตางานรวมหน่วยสุดท้ายของทีมวันนี้' : ''}`,
      confirmLabel: 'ยืนยันสร้าง',
      onConfirm: () => void start(),
    });
  }

  function confirmCancel() {
    if (!current || busy) return;
    setConfirmation({
      title: 'ยกเลิกงานนี้?',
      description: 'ถ้า worker ส่ง AI ไปแล้วอาจมีค่าใช้จ่าย โควตาจะไม่คืนอัตโนมัติ',
      confirmLabel: 'ยืนยันยกเลิก',
      onConfirm: () => void cancel(),
    });
  }

  function confirmRemove(job: ComparisonJob) {
    if (busy) return;
    setConfirmation({
      title: 'ลบรายงานนี้?',
      description: `ลบรายงาน ${brandList(job.sources)} หรือไม่? เนื้อหาจะถูกลบ กู้คืนไม่ได้ และโควตาไม่คืน ไม่ลบข้อความที่ส่ง LINE แล้วหรือประวัติการส่ง`,
      confirmLabel: 'ยืนยันลบ',
      onConfirm: () => void remove(job),
    });
  }

  async function copy() {
    if (!current?.report || !current.ready_to_share) return;
    setCopyMessage(''); setReviewError('');
    const url = comparisonShareUrl(window.location.origin, current.id);
    try {
      if (!navigator.clipboard) throw new Error('เบราว์เซอร์ไม่รองรับการคัดลอก');
      await navigator.clipboard.writeText(lineCopyText(
        lineDraft(current.report, current.sources.map((source) => source.brand_name), dateRange),
        url,
      ));
      setCopyMessage('คัดลอกข้อความแล้ว ยังไม่ได้ส่ง LINE');
    } catch (error) { setReviewError(`คัดลอกไม่สำเร็จ: ${errorMessage(error)}`); }
  }

  async function copyFlex() {
    if (!current?.report || !current.ready_to_share) return;
    setCopyMessage(''); setReviewError('');
    const url = comparisonShareUrl(window.location.origin, current.id);
    if (!url) {
      setReviewError('ต้องเปิดเว็บผ่าน HTTPS ที่ไม่ใช่ localhost ก่อนเตรียมการ์ดพร้อมลิงก์');
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error('เบราว์เซอร์ไม่รองรับการคัดลอก');
      const draft = lineDraft(current.report, current.sources.map((source) => source.brand_name), dateRange);
      await navigator.clipboard.writeText(JSON.stringify(lineFlexMessage(draft, url).contents, null, 2));
      setCopyMessage('คัดลอก Flex JSON สำหรับตรวจใน Simulator แล้ว ยังไม่ได้ส่ง LINE');
    } catch (error) { setReviewError(`คัดลอก Flex JSON ไม่สำเร็จ: ${errorMessage(error)}`); }
  }

  const visibleJobs = listing?.jobs.filter((job) =>
    job.sources.some((source) => source.brand_name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
    && (filter === 'all' || (filter === 'favorite' ? job.favorite : job.ready_to_share)));
  const step = currentPreview ? 3 : model ? 2 : 1;
  const budgetShare = currentPreview ? Math.min(100, Math.round((currentPreview.input_bytes / currentPreview.max_input_bytes) * 100)) : 0;
  const dateRange = current?.selection_date_range?.length === 2
    ? `${formatDay(current.selection_date_range[0])} – ${formatDay(current.selection_date_range[1])}` : undefined;

  return <div className="home-wrap">
    <header className="cmp-head">
      <Link to="/brand-summary" className="cmp-back"><ArrowLeft size={16} aria-hidden="true" /> เลือกแบรนด์จากรอบข้อมูล</Link>
      <h1>บทวิเคราะห์รวมข้ามแบรนด์</h1>
      <p className="cmp-lead">เลือกอย่างน้อย 2 แบรนด์ในรอบเดียวกัน ใช้สูงสุด 5 คลิปต่อแบรนด์ที่โพสต์ในช่วงข้อมูล</p>
    </header>
    {selection.error && <Notice>{selection.error}</Notice>}
    {!!idsValue && !validSelection && !selection.error && <Notice>เลือกอย่างน้อย 2 แบรนด์ในรอบเดียวกันจากหน้าสรุปแบรนด์ก่อน</Notice>}

    {operator && validSelection && <section className="cmp-panel" aria-labelledby="comparison-prepare-heading">
      <div className="cmp-panel__head">
        <h2 id="comparison-prepare-heading">สร้างบทวิเคราะห์จาก {selection.ids.length} แบรนด์ที่เลือก</h2>
        <span className="tag tag--mustard">AI 1 งาน · มีค่าใช้จ่าย</span>
      </div>
      <ol className="cmp-steps" aria-label="ขั้นตอนการสร้างบทวิเคราะห์">
        {['1 เลือกโมเดล', '2 ตรวจข้อมูล · ไม่เรียก AI', '3 ยืนยันสร้าง'].map((label, index) =>
          <li key={label}><span className={`tag ${step === index + 1 ? 'tag--top' : ''}`} aria-current={step === index + 1 ? 'step' : undefined}>{label}</span></li>)}
      </ol>
      <SummaryModelSelector models={models} model={model} error={modelsError} disabled={busy || preparing}
        onChange={setModel} onRetry={() => setModelsVersion((value) => value + 1)} />
      <div className="cmp-actions">
        <button type="button" className="btn" disabled={!model || preparing || busy} onClick={() => void check()}>
          {preparing ? 'กำลังตรวจข้อมูล · ยังไม่เรียก AI' : 'ตรวจข้อมูลก่อนสรุปรวม · ไม่เรียก AI'}
        </button>
      </div>
      {actionError && <Notice>{actionError}</Notice>}
      {currentPreview && <div className="cmp-preview">
        <ul className="cmp-sources">{currentPreview.sources.map((source) => <li key={source.brand_id} className="cmp-source">
          <strong>{source.brand_name}</strong>
          <span><span className="tag">{source.kind === 'saved_report' ? 'ใช้รายงานเดิม + ตัวเลขคลิป' : 'ใช้ข้อมูลคลิปและบทวิเคราะห์คลิปที่มี'}</span></span>
          <span className="mono">{source.clip_count} คลิป · บทวิเคราะห์ Gemini{currentPreview.period_coverage ? ' ในช่วง' : ''} {source.analyzed_clip_count} คลิป · ไม่ส่งวิดีโอไปวิเคราะห์ใหม่</span>
          {currentPreview.period_coverage?.brands.filter((brand) => brand.brand_id === source.brand_id).map((brand) =>
            <span className="mono" key={brand.brand_id}>ในช่วง {brand.clip_count} · นอกช่วง {brand.outside_count} · ไม่ทราบวัน/ช่วง {brand.unknown_count} คลิป</span>)}
        </li>)}</ul>
        <div className="cmp-stats">
          <div className="cmp-stat" data-level={budgetShare >= 85 ? 'high' : 'ok'}>
            <span className="stat__label">ขนาดข้อมูลเข้า เทียบงบต่อครั้ง</span>
            <span className="stat__num">{budgetShare}%</span>
            <div className="bar" aria-hidden="true"><span style={{ width: `${budgetShare}%` }} /></div>
            <small>{currentPreview.input_bytes.toLocaleString()} / {currentPreview.max_input_bytes.toLocaleString()} bytes</small>
          </div>
          <div className="cmp-stat">
            <span className="stat__label">โควตางานรวมของทีมวันนี้</span>
            <span className="stat__num">{currentPreview.quota.remaining}/{currentPreview.quota.limit}</span>
            <small>เวลาไทย · ทุกแบรนด์ใช้ 1 หน่วย</small>
          </div>
          <div className="cmp-stat">
            <span className="stat__label">เพดานการเรียก AI</span>
            <span className="stat__num">{currentPreview.max_requests} คำขอ</span>
            <small>output รวม thinking สูงสุด {currentPreview.max_output_tokens.toLocaleString()} tokens</small>
          </div>
        </div>
        {currentPreview.warnings.length > 0 && <details className="alert alert--warn cmp-warnings">
          <summary>คำเตือนข้อมูล ({currentPreview.warnings.length})</summary>
          <ul>{currentPreview.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        </details>}
        <p className="cmp-note">หากข้อมูลเกินงบ ระบบจะไม่ส่ง AI ไม่หักโควตา และไม่ตัดแบรนด์หรือข้อมูลทิ้งเอง จำนวน bytes ไม่ใช่จำนวน tokens หรือราคา โควตาตรวจและจองอีกครั้งที่เซิร์ฟเวอร์ นับงานที่ยกเลิกหรือไม่สำเร็จด้วย และไม่ใช่เพดานเงินบาท</p>
        <p className="cmp-note">งานรูปแบบใหม่ต้องใช้ worker รุ่นล่าสุด หากเพิ่งอัปเดตระบบให้ปิดและเปิด worker ใหม่ก่อนส่งงาน</p>
        {currentPreview.run_active && <Notice>รอบข้อมูลยังทำงานอยู่ กรุณารอให้เสร็จก่อน</Notice>}
        {!currentPreview.period_coverage && <Notice>API ยังไม่รองรับรายงานรูปแบบใหม่ กรุณาอัปเดตและรีสตาร์ต API ก่อนสร้างรายงาน</Notice>}
        {currentPreview.period_coverage?.clip_count === 0 && <Notice>ไม่มีคลิปที่ยืนยันวันโพสต์ในช่วงข้อมูล จึงยังไม่ส่ง AI</Notice>}
        {!currentPreview.quota.remaining && <Notice>โควตาสร้างงานใหม่วันนี้หมดแล้ว งานเดิมที่ข้อมูลตรงกันยังเปิดซ้ำจากคลังได้</Notice>}
        {currentPreview.quota.remaining === 1 && !currentPreview.existing_job_id && <Notice tone="warn">เหลือโควตางานรวมหน่วยสุดท้ายของทีมวันนี้ โปรดตรวจข้อมูลก่อนยืนยัน</Notice>}
        <div className="cmp-actions">
          {currentPreview.existing_job_id ? <button type="button" className="btn btn--primary" onClick={() => {
            requestReportScroll(currentPreview.existing_job_id!);
            const next = new URLSearchParams(params); next.set('report', currentPreview.existing_job_id!); setParams(next);
          }}>เปิดงานเดิมที่ข้อมูลตรงกัน · ไม่ใช้โควตาเพิ่ม</button> : <button type="button" className="btn btn--primary"
            disabled={busy || preparing || currentPreview.run_active || !currentPreview.quota.remaining || !currentPreview.period_coverage || currentPreview.period_coverage.clip_count === 0} onClick={confirmStart}>
            {busy ? 'กำลังส่งงาน' : 'ยืนยันสร้างบทวิเคราะห์รวม · AI 1 งาน (มีค่าใช้จ่าย)'}
          </button>}
        </div>
      </div>}
    </section>}

    {reportId && <section ref={reportSection} className="cmp-panel" aria-labelledby="comparison-report-heading">
      <div className="cmp-panel__head">
        <h2 id="comparison-report-heading">{current ? brandList(current.sources) : 'กำลังเปิดรายงาน'}</h2>
        <button type="button" className="btn" disabled={busy} onClick={() => setDetailVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />&nbsp;ตรวจสถานะอีกครั้ง</button>
      </div>
      {detailError && <Notice>{detailError}</Notice>}
      {!current && !detailError && <div className="empty" role="status">กำลังเปิดรายงาน</div>}
      {current && <>
        <div className="cmp-tags">
          <span className={`tag ${statusTones[current.status] ?? ''}`}>{statusNames[current.status] || current.status}</span>
          <span className={`tag ${current.ready_to_share ? 'tag--sage' : 'tag--mustard'}`}>{current.ready_to_share ? 'พร้อมแชร์' : 'รอตรวจ'}</span>
          {current.favorite && <span className="tag tag--top">รายการโปรด</span>}
        </div>
        <p className="cmp-meta">โมเดลที่เลือก {current.model}{current.model_used && <> · รุ่นที่ Gemini รายงาน {current.model_used}</>} · สร้าง {formatDate(current.created_at)} · ช่วงข้อมูล {dateRange ?? 'ต้นทางไม่ได้ระบุช่วงเวลา'} · เก็บฉบับนี้แยก ไม่เขียนทับรายงานเดิม</p>
        {['complete', 'failed'].includes(current.status) && <p className="cmp-note">
          {current.usage && Object.keys(current.usage).length > 0
            ? <>Gemini รายงาน tokens: {[
              ['input', current.usage.prompt_token_count], ['output', current.usage.candidates_token_count],
              ['thinking', current.usage.thoughts_token_count], ['รวม', current.usage.total_token_count],
            ].filter((item): item is [string, number] => typeof item[1] === 'number')
              .map(([label, count]) => `${label} ${count.toLocaleString('th-TH')}`).join(' · ')}</>
            : 'ไม่มีข้อมูลจำนวน tokens จาก Gemini สำหรับงานนี้'}
          {' · '}ไม่ใช่ยอดเงิน ตรวจค่าใช้จ่ายจริงจากบัญชีผู้ให้บริการและโควตา LINE แยกกัน
        </p>}
        <ul className="cmp-sources">{current.sources.map((source) => <li key={source.brand_id} className="cmp-source">
          <strong>{source.brand_name}</strong>
          <span><span className="tag">{sourceLabel(source)}</span>{source.freshness === 'unverified' && <> <span className="tag tag--pink">ยังยืนยันความสดไม่ได้</span></>}</span>
          <span className="mono">{source.clip_count} คลิป</span>
        </li>)}</ul>
        {current.message && <Notice>{current.message === 'Gemini comparison ended with finish reason MAX_TOKENS; no automatic retry.'
          ? 'Gemini ใช้ tokens ถึงเพดานก่อนเขียนรายงานเสร็จ ไม่มีการส่งซ้ำอัตโนมัติ และอาจมีค่าใช้จ่าย'
          : current.message}</Notice>}
        {activeStatuses.includes(current.status) && <>
          <ComparisonProgress job={current} stale={!!detailError} />
          <div className="cmp-actions">
          {operator && <button type="button" className="btn" disabled={busy} onClick={confirmCancel}>ยกเลิกงาน</button>}
          </div>
        </>}
        {reviewError && <Notice>{reviewError}</Notice>}
        {operator && ['complete', 'failed'].includes(current.status) && <div className="cmp-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => confirmRemove(current)}>ลบรายงานนี้</button>
        </div>}
        {current.status === 'complete' && current.report && <>
          <Notice tone="warn">รายงาน AI ต้องตรวจตัวเลข หลักฐาน และข้อสันนิษฐานก่อนใช้ การมีผลรวมนี้ไม่ได้หมายความว่าแบรนด์ที่ขาดมีรายงานเดี่ยวแล้ว</Notice>
          <div className="cmp-actions">
            {operator && <>
              <button type="button" className="btn" disabled={busy} aria-pressed={current.favorite}
                onClick={(event) => void toggleFavorite(event.currentTarget.querySelector('svg'))}>
                <Star size={16} aria-hidden="true" fill={current.favorite ? 'currentColor' : 'none'} />&nbsp;รายการโปรด
              </button>
              <button type="button" className="btn" disabled={busy} onClick={() => void markReady()}>{current.ready_to_share ? 'เปลี่ยนเป็นรอตรวจ' : 'ตรวจแล้ว · พร้อมแชร์'}</button>
            </>}
            <button type="button" className="btn btn--primary" disabled={!current.ready_to_share || busy} onClick={() => void copy()}>คัดลอกข้อความสำหรับ LINE</button>
            <button type="button" className="btn" disabled={!current.ready_to_share || busy} onClick={() => void copyFlex()}>คัดลอก Flex JSON สำหรับตรวจ</button>
          </div>
          {copyMessage && <Notice tone="ok">{copyMessage}</Notice>}
          <details className="cmp-line-preview">
            <summary>ดูตัวอย่างการ์ดสำหรับ LINE</summary>
            <LinePreview report={current.report} brandNames={current.sources.map((source) => source.brand_name)}
              reportId={current.id} dateRange={dateRange} />
            <p className="cmp-note">Flex JSON ใช้ตรวจรูปแบบใน LINE Flex Message Simulator ไม่ใช่ข้อความที่ส่งเข้าแชท ตรวจนโยบายข้อมูลก่อนนำเนื้อหาไปวางในบริการภายนอก</p>
          </details>
          {operator && <LineDeliveryPanel key={current.id} jobId={current.id} ready={current.ready_to_share} disabled={busy} />}
          <hr className="hazard" aria-hidden="true" style={{ margin: '28px 0 8px' }} />
          <Suspense fallback={<div className="empty" role="status">กำลังแสดงเนื้อหารายงาน</div>}><BrandSummaryReport report={current.report} analytics={current.analytics} /></Suspense>
        </>}
        {current.status === 'failed' && <Notice tone="warn">ไม่มีการลอง AI ซ้ำอัตโนมัติ หากต้องการส่งใหม่ ให้ตรวจข้อมูลด้านบนใหม่และยืนยันอีกครั้ง อาจมีค่าใช้จ่ายซ้ำ</Notice>}
      </>}
    </section>}

    <section className="cmp-library" aria-labelledby="comparison-library-heading">
      <div className="home-section__head">
        <h2 id="comparison-library-heading">คลังบทวิเคราะห์รวม</h2>
        <button type="button" className="btn" onClick={() => setListVersion((value) => value + 1)}><RefreshCw size={16} aria-hidden="true" />&nbsp;โหลดคลังใหม่</button>
      </div>
      <div className="cmp-filters">
        <div className="field"><label htmlFor="comparison-search">ค้นหาแบรนด์ในหน้านี้</label>
          <input id="comparison-search" type="search" className="input" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="field"><label htmlFor="comparison-filter">ตัวกรองในหน้านี้</label>
          <Select id="comparison-filter" className="select" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">ทั้งหมด</option><option value="favorite">รายการโปรด</option><option value="ready">พร้อมแชร์</option>
          </Select></div>
      </div>
      {listError && <Notice>{listError}</Notice>}
      {!listing && !listError && <Loading label="กำลังโหลดคลังรายงาน" />}
      {listing && <>
        <p className="cmp-quota mono">โควตางานรวมของทีมวันนี้ {listing.quota.used}/{listing.quota.limit} งาน · เปิดอ่านรายงานเดิมไม่หักโควตา AI</p>
        <div className="cmp-grid">{visibleJobs?.map((job) => <article key={job.id} className="card cmp-job" data-status={job.status} data-selected={job.id === reportId}>
          <div className="card__body">
            <h3>{brandList(job.sources)}</h3>
            <div className="cmp-tags" style={{ margin: 0 }}>
              <span className={`tag ${statusTones[job.status] ?? ''}`}>{statusNames[job.status] || job.status}</span>
              <span className={`tag ${job.ready_to_share ? 'tag--sage' : 'tag--mustard'}`}>{job.ready_to_share ? 'พร้อมแชร์' : 'รอตรวจ'}</span>
              {job.favorite && <span className="tag tag--top">รายการโปรด</span>}
            </div>
            <p className="mono" style={{ fontSize: '.875rem' }}>สร้าง {formatDate(job.created_at)} · {job.model}</p>
            <div className="cmp-actions" style={{ marginTop: 0 }}>
              <button type="button" className="btn" onClick={() => openReport(job)}>เปิดงานและรายงาน</button>
              {operator && ['complete', 'failed'].includes(job.status) && <button type="button" className="btn"
                disabled={busy} onClick={() => confirmRemove(job)}>ลบรายงาน</button>}
            </div>
          </div>
        </article>)}</div>
        {visibleJobs?.length === 0 && <div className="empty">ยังไม่มีรายงานตรงตัวกรองในหน้านี้</div>}
        <div className="cmp-pager">
          <button type="button" className="btn" disabled={page === 1} onClick={() => setPage((value) => value - 1)}>หน้าก่อน</button>
          <span className="mono">หน้า {page}</span>
          <button type="button" className="btn" disabled={!listing.has_next} onClick={() => setPage((value) => value + 1)}>หน้าถัดไป</button>
        </div>
      </>}
    </section>
    <ConfirmDialog open={!!confirmation} title={confirmation?.title ?? ''} description={confirmation?.description ?? ''}
      cancelLabel="กลับไปก่อน" confirmLabel={confirmation?.confirmLabel ?? 'ยืนยัน'}
      onClose={() => setConfirmation(undefined)} onConfirm={() => {
        const action = confirmation?.onConfirm;
        setConfirmation(undefined);
        action?.();
      }} />
  </div>;
}
