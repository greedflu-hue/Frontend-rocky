import { ArrowLeft, FileText } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, post, type BrandSummaryBrand, type BrandSummaryPreview, type BrandSummaryRun, type BrandSummaryStatus } from '../api';
import { Notice } from '../components/RetroNotice';
import { BatchBrandSummary } from '../features/brand-summary/BatchBrandSummary';
import { useConfirm } from '../components/useConfirm';
import { PageErrorBoundary } from '../components/PageErrorBoundary';
import { FeedbackRoadmap } from '../features/brand-summary/FeedbackRoadmap';
import { HomeInsightManagement } from '../features/brand-summary/HomeInsightManagement';
import { SummaryModelSelector } from '../features/brand-summary/SummaryModelSelector';
import { RunPicker } from '../features/brand-summary/RunPicker';
import { SavedSummaryList, SavedSummaryReport } from '../features/brand-summary/SavedSummaries';
import { SelectedBrandReports } from '../features/brand-summary/SelectedBrandReports';
import { selectedReportIds } from '../features/brand-summary/reportText';
import { isActiveJob } from '../lib/jobStatus';
import { errorMessage } from '../lib/presentation';
import { Loading } from '../components/Loading';

const selectionKey = 'kalosight-brand-summary-selection';
const BrandSummaryReport = lazy(() => import('../features/brand-summary/BrandSummaryReport')
  .then((module) => ({ default: module.BrandSummaryReport })));
const jobStatusNames: Record<string, string> = { queued: 'รอ worker', running: 'กำลังประมวลผล', complete: 'สำเร็จ', failed: 'ไม่สำเร็จ' };
/** One 9:16 frame per clip, filled when the clip has its analysis; a bar once the frames would not fit. */
function ClipFrames({ brand }: { brand: BrandSummaryBrand }) {
  if (brand.clip_count > 12) return <span className="bs-frames__bar" aria-hidden="true">
    <i style={{ transform: `scaleX(${brand.report_count / brand.clip_count})` }} /></span>;
  return <span className="bs-frames" aria-hidden="true">
    {Array.from({ length: brand.clip_count }, (_, index) => <i key={index} data-done={index < brand.report_count} />)}</span>;
}

export function BrandSummaryPage({ operator }: { operator: boolean }) {
  const [params] = useSearchParams();
  const saved = params.get('saved');
  return saved ? <SavedSummaryReport id={saved} /> : <BrandSummaryWorkspace operator={operator} />;
}

function BrandSummaryWorkspace({ operator }: { operator: boolean }) {
  const [params, setParams] = useSearchParams();
  const openedFromList = !!useLocation().state?.fromList;
  const navigate = useNavigate();
  const linkedSelection = useMemo(() => {
    try {
      return { ids: selectedReportIds(params.get('brands')), error: '' };
    } catch (error) {
      return { ids: [], error: errorMessage(error) };
    }
  }, [params]);
  const [selection, setSelection] = useState(() => {
    if (params.get('run')) return { runId: params.get('run')!, brandId: params.get('brand') || '', storageError: false };
    try {
      const saved = new URLSearchParams(sessionStorage.getItem(selectionKey) || '');
      return { runId: saved.get('run') || '', brandId: saved.get('brand') || '', storageError: false };
    } catch {
      return { runId: '', brandId: '', storageError: true };
    }
  });
  const [runs, setRuns] = useState<BrandSummaryRun[]>();
  const { runId, brandId } = selection;
  const [storageError, setStorageError] = useState(selection.storageError);
  const [brands, setBrands] = useState<BrandSummaryBrand[]>();
  const [brandSearch, setBrandSearch] = useState('');
  const [batchIds, setBatchIds] = useState<number[]>(linkedSelection.ids);
  const [showSelectedReports, setShowSelectedReports] = useState(params.get('view') === 'selected');
  const [showBatchSummary, setShowBatchSummary] = useState(false);
  const [models, setModels] = useState<string[]>();
  const [model, setModel] = useState('');
  const [batchModel, setBatchModel] = useState('');
  const [modelsError, setModelsError] = useState('');
  const [modelsAttempt, setModelsAttempt] = useState(0);
  const [runsError, setRunsError] = useState('');
  const [brandsError, setBrandsError] = useState('');
  const [preview, setPreview] = useState<BrandSummaryPreview>();
  const [previewError, setPreviewError] = useState('');
  const [previewRequested, setPreviewRequested] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [status, setStatus] = useState<BrandSummaryStatus>();
  const [statusError, setStatusError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusVersion, setStatusVersion] = useState(0);
  const requestId = useRef<string | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const reportSection = useRef<HTMLElement>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ runId: string; brandId: string }>();
  const [reportError, setReportError] = useState('');
  const [viewingReport, setViewingReport] = useState(false);
  const reportCache = useRef(new Map<string, BrandSummaryStatus>());
  const loadSavedStatus = useCallback(async (id: number, signal: AbortSignal) => {
    const key = `${runId}:${id}`;
    const cached = reportCache.current.get(key);
    if (cached?.saved_report) return cached;
    const result = await api<BrandSummaryStatus>(`brand-summary/runs/${runId}/brands/${id}/status/`, { signal });
    if (!signal.aborted) reportCache.current.set(key, result);
    return result;
  }, [runId]);

  useEffect(() => {
    const linkedRun = params.get('run');
    if (!linkedRun) {
      setViewingReport(false);
      setReportTarget(undefined);
      return;
    }
    const linkedBrand = params.get('brand') || '';
    setSelection({ runId: linkedRun, brandId: linkedBrand, storageError: false });
    // A report address only restores ticks on first load (useState above); later ticks are newer than the address.
    if (params.get('view') !== 'report') {
      setBatchIds(linkedSelection.ids);
      setShowSelectedReports(params.get('view') === 'selected' && !linkedSelection.error);
    }
    setDialogOpen(false);
    setViewingReport(params.get('view') === 'report' && !!linkedBrand);
    setReportTarget(params.get('view') === 'report' && linkedBrand ? { runId: linkedRun, brandId: linkedBrand } : undefined);
  }, [params, linkedSelection]);

  useEffect(() => {
    try {
      sessionStorage.setItem(selectionKey, new URLSearchParams({ run: runId, brand: brandId }).toString());
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [runId, brandId]);

  useEffect(() => {
    if ((!dialogOpen && (!operator || !showBatchSummary || batchIds.length === 0)) || models) return;
    const controller = new AbortController();
    setModelsError('');
    api<{ models: string[]; default: string }>('brand-summary/models/', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setModels(result.models);
          setModel(result.default);
          setBatchModel(result.default);
        }
      })
      .catch((error) => { if (!controller.signal.aborted) setModelsError(errorMessage(error)); });
    return () => controller.abort();
  }, [dialogOpen, batchIds.length, models, modelsAttempt, operator, showBatchSummary]);

  useEffect(() => {
    const controller = new AbortController();
    api<{ runs: BrandSummaryRun[] }>('brand-summary/runs/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setRuns(result.runs); })
      .catch((error) => { if (!controller.signal.aborted) setRunsError(errorMessage(error)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setBrands(undefined);
    setBrandsError('');
    if (!runId) return;
    const controller = new AbortController();
    api<{ brands: BrandSummaryBrand[] }>('brand-summary/runs/' + runId + '/brands/', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setBrands(result.brands); })
      .catch((error) => { if (!controller.signal.aborted) setBrandsError(errorMessage(error)); });
    return () => controller.abort();
  }, [runId]);

  useEffect(() => {
    setPreview(undefined);
    setPreviewError('');
    if (!previewRequested || !runId || !brandId || !model) return;
    const controller = new AbortController();
    api<BrandSummaryPreview>('brand-summary/runs/' + runId + '/brands/' + brandId + '/preview/?' + new URLSearchParams({ model }), { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setPreview(result); })
      .catch((error) => { if (!controller.signal.aborted) setPreviewError(errorMessage(error)); });
    return () => controller.abort();
  }, [runId, brandId, model, previewRequested, previewAttempt]);

  useEffect(() => {
    setStatus(reportCache.current.get(`${runId}:${brandId}`));
    setStatusError('');
    setActionError('');
    requestId.current = undefined;
    if (!runId || !brandId) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      let shouldPoll = false;
      let delay = 15000;
      try {
        const result = await api<BrandSummaryStatus>('brand-summary/runs/' + runId + '/brands/' + brandId + '/status/', { signal: controller.signal });
        if (!controller.signal.aborted) {
          reportCache.current.set(`${runId}:${brandId}`, result);
          setStatus(result);
          setStatusError('');
          if (result.saved_report) {
            setBrands((current) => current?.map((brand) => String(brand.id) === brandId
              ? { ...brand, summary_available: true } : brand));
          }
        }
        shouldPoll = result.job?.status === 'queued' || result.job?.status === 'running';
        delay = 5000;
      } catch (error) {
        if (!controller.signal.aborted) {
          setStatusError(errorMessage(error));
          shouldPoll = true;
        }
      }
      if (!controller.signal.aborted && shouldPoll) timer = window.setTimeout(poll, delay);
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [runId, brandId, statusVersion]);

  const [ask, confirmDialog] = useConfirm();

  function askStart() {
    if (!preview || preview.model !== model || !status || !operator) return;
    const existing = !!status.saved_report;
    ask({
      title: `สร้างสรุปของ ${preview.brand_name}?`,
      description: `ส่งข้อมูลไปยัง Gemini รุ่น ${preview.model} สูงสุด 1 คำขอ (output รวม thinking สูงสุด ${preview.max_output_tokens.toLocaleString()} tokens) อาจมีค่าใช้จ่าย${existing ? ' รายงานเดิมจะยังเก็บไว้' : ''}`,
      confirmLabel: 'ยืนยันสร้าง', onConfirm: () => void startSummary(preview, existing),
    });
  }

  async function startSummary(checked: BrandSummaryPreview, existing: boolean) {
    setBusy(true);
    setActionError('');
    try {
      requestId.current ??= crypto.randomUUID();
      await post('brand-summary/runs/' + checked.run_id + '/brands/' + checked.brand_id + '/start/', {
        request_id: requestId.current, fingerprint: checked.fingerprint, model: checked.model, confirm: true,
        confirm_new_report: existing,
      });
      requestId.current = undefined;
      setStatusVersion((value) => value + 1);
    } catch (error) { setActionError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  function askCancel() {
    const job = status?.job;
    if (!job || !operator) return;
    ask({
      ...(job.status === 'running'
        ? { title: 'ยกเลิกงานที่สถานะไม่แน่นอน?', description: 'คำขอ Gemini อาจทำงานไปแล้วและมีค่าใช้จ่าย การเริ่มใหม่อาจเสียค่าใช้จ่ายซ้ำ ควรตรวจสอบ worker ก่อน' }
        : { title: 'ยกเลิกงานที่รอ worker?', description: 'งานนี้จะถูกนำออกจากคิว ถ้า worker เพิ่งเริ่มทำอาจมีค่าใช้จ่าย' }),
      confirmLabel: 'ยืนยันยกเลิก', onConfirm: () => void cancelSummary(job.id),
    });
  }

  async function cancelSummary(jobId: string) {
    setBusy(true);
    setActionError('');
    try {
      await post('brand-summary/jobs/' + jobId + '/cancel/', { confirm: true });
      setStatusVersion((value) => value + 1);
    } catch (error) { setActionError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  const selectedBrand = brands?.find((brand) => String(brand.id) === brandId);
  const visibleBrands = brands?.filter((brand) => brand.name.toLocaleLowerCase().includes(brandSearch.trim().toLocaleLowerCase()));
  const selectedBrands = useMemo(() => brands?.filter((brand) => batchIds.includes(brand.id)) || [], [brands, batchIds]);
  const selectionMissing = !!brands && selectedBrands.length !== batchIds.length;
  const currentPreview = previewRequested && preview && preview.run_id === runId && String(preview.brand_id) === brandId && preview.model === model ? preview : undefined;
  const activeJob = status?.job && isActiveJob(status.job.status);
  const savedCount = brands?.filter((brand) => brand.summary_available).length;
  const clipCount = brands?.reduce((total, brand) => total + brand.clip_count, 0);
  const brandGroups = [
    { title: 'มีรายงานแล้ว', brands: visibleBrands?.filter((brand) => brand.summary_available) ?? [] },
    { title: 'ยังไม่มีรายงาน', brands: visibleBrands?.filter((brand) => !brand.summary_available) ?? [] },
  ].filter((group) => group.brands.length > 0);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (dialogOpen && selectedBrand && !element.open) element.showModal();
    if ((!dialogOpen || !selectedBrand) && element.open) element.close();
  }, [dialogOpen, selectedBrand]);

  useEffect(() => {
    if (!reportTarget || reportTarget.runId !== runId || reportTarget.brandId !== brandId) return;
    if (statusError) {
      setReportError(`เปิดรายงานไม่สำเร็จ: ${statusError}`);
      setReportTarget(undefined);
      setViewingReport(false);
    } else if (status) {
      if (status.saved_report) {
        if (!brands && !brandsError) return;
        if (selectedBrand && reportSection.current) {
          setViewingReport(true);
        } else {
          setReportError('ไม่พบแบรนด์นี้ในรอบที่เลือก กรุณาตรวจสอบลิงก์รายงาน');
          setViewingReport(false);
        }
      } else {
        setReportError('ไม่พบรายงานที่บันทึกไว้ กรุณาตรวจสอบสถานะแบรนด์อีกครั้ง');
        setViewingReport(false);
      }
      setReportTarget(undefined);
    }
  }, [reportTarget, runId, brandId, status, statusError, brands, brandsError, selectedBrand]);

  useEffect(() => {
    if (!viewingReport || !reportSection.current) return;
    reportSection.current.focus({ preventScroll: true });
    reportSection.current.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, [viewingReport, runId, brandId, Boolean(status?.saved_report), Boolean(selectedBrand)]);

  function selectBrand(id: number) {
    if (busy) return;
    setReportTarget(undefined);
    setReportError('');
    setDialogOpen(true);
    if (String(id) === brandId) return;
    setStatus(undefined); setPreview(undefined); setPreviewRequested(false);
    setSelection({ runId, brandId: String(id), storageError: false });
  }

  function viewReport(id: number) {
    if (busy) return;
    setDialogOpen(false);
    setReportError('');
    setViewingReport(true);
    setReportTarget({ runId, brandId: String(id) });
    const cached = String(id) === brandId && status?.saved_report
      ? status : reportCache.current.get(`${runId}:${id}`);
    setStatus(cached?.saved_report ? cached : undefined);
    setStatusError(''); setPreview(undefined); setPreviewRequested(false);
    setSelection({ runId, brandId: String(id), storageError: false });
    if (String(id) === brandId && !cached?.saved_report) setStatusVersion((value) => value + 1);
    // The address remembers the open report and the ticked brands, so a reload or a shared link comes back here.
    setParams({ run: runId, brand: String(id), view: 'report', ...(batchIds.length > 0 && batchIds.length <= 50 && { brands: batchIds.join(',') }) },
      { state: { fromList: !params.has('run') } });
  }

  function returnToBrands() {
    // Step back rather than add a second list entry, which would make the browser's Back seem dead.
    if (openedFromList) navigate(-1);
    else setParams({}, { replace: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function toggleBrand(id: number, checked: boolean) {
    setBatchIds((current) => checked ? [...current, id].sort((a, b) => a - b) : current.filter((item) => item !== id));
  }

  return <div className="home-wrap">
    {confirmDialog}
    <header className="sum-head">
      <div className="sum-head__copy">
        <h1>สรุปแบรนด์</h1>
        <p className="cmp-lead">เลือกแบรนด์เพื่ออ่านรายงาน แล้วนำข้อแนะนำไปลองกับคลิปถัดไป</p>
      </div>
      {!viewingReport && <Link className="btn" to="/brand-comparisons">คลังบทวิเคราะห์รวม</Link>}
    </header>
    {storageError && <Notice>เบราว์เซอร์ไม่สามารถจำแบรนด์ที่เลือกได้ เมื่อกลับมาหน้านี้อาจต้องเลือกใหม่</Notice>}
    {linkedSelection.error && <Notice>{linkedSelection.error}</Notice>}
    {reportError && <Notice>{reportError}</Notice>}
    {reportTarget && !status?.saved_report && <div className="cmp-actions" style={{ marginBottom: 24 }}>
      <p role="status" className="sum-muted">กำลังเปิดรายงานที่บันทึกไว้ · ไม่ได้เรียก AI ใหม่</p>
      <button type="button" className="btn" onClick={returnToBrands}>กลับไปเลือกแบรนด์</button>
    </div>}
    <div hidden={viewingReport}>
      <section className="bs-run" aria-labelledby="summary-run-heading">
        <div className="sum-run">
          <div>
            {runsError && <Notice>{runsError}</Notice>}
            {!runsError && !runs && <Loading label="กำลังโหลดรอบการทำงาน" />}
            {runs && runs.length > 0 && <div className="field">
              <label id="summary-run-heading" htmlFor="summary-run">รอบการทำงาน</label>
              <RunPicker runs={runs} value={runId} disabled={busy}
                onChange={(value) => {
                  if (value === runId) return;
                  setStatus(undefined); setPreview(undefined); setBrands(undefined); setBrandSearch('');
                  setBatchIds([]);
                  setShowSelectedReports(false);
                  setShowBatchSummary(false);
                  setParams({}, { replace: true });
                  setDialogOpen(false);
                  setReportTarget(undefined); setReportError('');
                  setPreviewRequested(false); setSelection({ runId: value, brandId: '', storageError: false });
                }} />
            </div>}
            {runs && runs.length === 0 && <div className="empty" role="status">ยังไม่มีรอบการทำงาน</div>}
          </div>
          {brands && <p className="bs-run__facts" aria-label="ภาพรวมรอบที่เลือก">
            <strong>{savedCount} จาก {brands.length} แบรนด์</strong> มีรายงานแล้ว จากคลิปทั้งหมด {clipCount} คลิปในรอบนี้
          </p>}
        </div>
      </section>

      <section className="sum-panel bs-index" aria-labelledby="summary-brands-heading">
        <div className="sum-panel__head">
          <div>
            <h2 id="summary-brands-heading">แบรนด์ในรอบนี้</h2>
            <p className="sum-muted">กดชื่อแบรนด์เพื่อดูรายละเอียด หรือติ๊กหลายแบรนด์เพื่อดูรายงานพร้อมกัน{operator ? 'และสั่งสรุปเป็นชุด' : ''}</p>
          </div>
          {brands && brands.length > 0 && <div className="field sum-search">
            <label htmlFor="summary-brand-search">ค้นหาแบรนด์</label>
            <input id="summary-brand-search" type="search" className="input" value={brandSearch}
              onChange={(event) => setBrandSearch(event.target.value)} placeholder="ค้นหาชื่อแบรนด์" />
          </div>}
        </div>
        {brands && brands.length > 0 && batchIds.length > 0 && <div className="sum-toolbar" role="group" aria-label="การทำงานกับแบรนด์ที่เลือก">
          <strong>เลือกแล้ว {batchIds.length} แบรนด์</strong>
          <div className="sum-toolbar__actions">
            {operator && (batchIds.length >= 2 && !selectionMissing
              ? <Link className="btn btn--primary" to={'/brand-comparisons?' + new URLSearchParams({ run: runId, brands: batchIds.join(',') })}>วิเคราะห์เปรียบเทียบ · AI 1 งาน</Link>
              : <button type="button" className="btn" disabled>วิเคราะห์เปรียบเทียบ · เลือกอย่างน้อย 2 แบรนด์</button>)}
            <button type="button" className="btn" disabled={busy || selectionMissing} onClick={() => setShowSelectedReports(true)}>เปิดชุดรายงานเดิม · ไม่ใช้ AI</button>
            {operator && <button type="button" className="btn" disabled={busy || selectionMissing} onClick={() => setShowBatchSummary((value) => !value)}>{showBatchSummary ? 'ซ่อนคิวรายแบรนด์' : 'สร้างรายงานเดี่ยวแยกแบรนด์'}</button>}
            <button type="button" className="btn" disabled={busy} onClick={() => {
              setBatchIds([]); setShowSelectedReports(false); setShowBatchSummary(false); setParams({}, { replace: true });
            }}>ล้างที่เลือก</button>
          </div>
        </div>}
        {selectionMissing && <Notice>มีแบรนด์ที่ไม่อยู่ในรอบนี้ กรุณาล้างที่เลือกแล้วเลือกใหม่ ระบบจะไม่รวมรายงานเพียงบางส่วน</Notice>}
        {brandsError && <Notice>{brandsError}</Notice>}
        {!runId && <div className="empty">เลือกรอบการทำงานด้านบนก่อน แล้วระบบจะแสดงรายชื่อแบรนด์และคลิปในรอบนั้น</div>}
        {showSelectedReports && brands && batchIds.length > 0 && !selectionMissing && <SelectedBrandReports
          key={`${runId}:${batchIds.join(',')}`} runId={runId} brands={selectedBrands}
          loadStatus={loadSavedStatus} onViewReport={viewReport}
        />}
        {operator && showBatchSummary && brands && batchIds.length > 0 && !selectionMissing && <BatchBrandSummary
          key={`${runId}:${batchIds.join(',')}`} runId={runId}
          model={batchModel} models={models} modelsError={modelsError} onModelChange={setBatchModel}
          onModelsRetry={() => setModelsAttempt((value) => value + 1)}
          brands={selectedBrands} busy={busy} setBusy={setBusy}
          onSubmitted={() => setStatusVersion((value) => value + 1)}
          onAvailable={(ids) => setBrands((current) => current?.map((brand) =>
            ids.includes(brand.id) && !brand.summary_available ? { ...brand, summary_available: true } : brand))}
          onOpenBrand={selectBrand}
          onViewReport={viewReport}
        />}
        {runId && !brandsError && (!brands ? <Loading label="กำลังโหลดแบรนด์" />
          : brands.length === 0 ? <div className="empty" role="status">ยังไม่มีแบรนด์ในรอบนี้</div>
          : visibleBrands?.length === 0 ? <div className="empty">ไม่พบแบรนด์ที่ค้นหา</div>
          : <>
            <p className="bs-legend"><span className="bs-frames" aria-hidden="true"><i data-done="true" /></span> คลิปที่วิเคราะห์แล้ว
              <span className="bs-frames" aria-hidden="true"><i /></span> คลิปที่ยังไม่ได้วิเคราะห์</p>
            {brandGroups.map((group) => <div key={group.title} className="bs-group">
              <h3>{group.title} <span>{group.brands.length}</span></h3>
              <ul>
                {group.brands.map((brand) => <li key={brand.id} className="bs-brand" data-busy={busy}
                  data-current={String(brand.id) === brandId} onClick={() => selectBrand(brand.id)}>
                  <label className="sum-check" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" disabled={busy} aria-label={`เลือก ${brand.name} สำหรับรวมรายงาน`}
                      checked={batchIds.includes(brand.id)} onClick={(event) => event.stopPropagation()}
                      onChange={(event) => toggleBrand(brand.id, event.target.checked)} />
                  </label>
                  <button type="button" className="bs-brand__name" disabled={busy} aria-pressed={String(brand.id) === brandId}
                    aria-label={`${String(brand.id) === brandId ? 'กำลังดู' : 'เลือก'} ${brand.name}`}
                    onClick={(event) => { event.stopPropagation(); selectBrand(brand.id); }}>{brand.name}</button>
                  <div className="bs-brand__clips">
                    <ClipFrames brand={brand} />
                    <small>วิเคราะห์แล้ว {brand.report_count} จาก {brand.clip_count} คลิป</small>
                  </div>
                  {brand.summary_available && <button type="button" className="btn" disabled={busy}
                    aria-label={`ดูรายงาน ${brand.name}`} onClick={(event) => { event.stopPropagation(); viewReport(brand.id); }}>
                    <FileText aria-hidden="true" size={16} />&nbsp;ดูรายงาน
                  </button>}
                </li>)}
              </ul>
            </div>)}
          </>)}
      </section>

      <dialog ref={dialog} aria-labelledby="summary-preview-title" className="sum-dialog"
        onCancel={(event) => { event.preventDefault(); if (!busy) setDialogOpen(false); }}>
        {selectedBrand && <>
          <div className="sum-dialog__head">
            <div>
              <h2 id="summary-preview-title">{selectedBrand.name}</h2>
              <p className="sum-muted">ตรวจข้อมูลก่อนสร้างหรือเปิดรายงาน</p>
            </div>
            <button type="button" className="btn" autoFocus disabled={busy} onClick={() => setDialogOpen(false)} aria-label="ปิดรายละเอียดแบรนด์">ปิด</button>
          </div>
          <div className="sum-dialog__body">
            <div className="sum-pairs">
              <div className="cmp-stat"><span className="stat__label">คลิปในแบรนด์</span><span className="stat__num">{selectedBrand.clip_count}</span></div>
              <div className="cmp-stat"><span className="stat__label">วิเคราะห์รายคลิปแล้ว</span><span className="stat__num">{selectedBrand.report_count} <small>/ {selectedBrand.clip_count}</small></span></div>
            </div>
            {!busy && <div><Link className="btn" to={'/clips?' + new URLSearchParams({ run: runId, brand: selectedBrand.name })}>ดูคลิปของแบรนด์</Link></div>}
            {!status && !statusError && <p role="status" className="sum-muted">กำลังตรวจสอบรายงานที่บันทึกไว้</p>}
            <div className="sum-box">
              <h3>ตรวจข้อมูลก่อนสร้างสรุป</h3>
              <p className="sum-muted">ตรวจจำนวนคลิปและโมเดลโดยไม่ส่งคำขอ Gemini</p>
              <SummaryModelSelector models={models} model={model} error={modelsError} disabled={busy}
                onChange={(value) => { setPreview(undefined); setModel(value); }}
                onRetry={() => setModelsAttempt((value) => value + 1)} />
              <div><button type="button" className="btn" onClick={() => { setPreviewRequested(true); setPreviewAttempt((value) => value + 1); }}
                disabled={busy || !model || (previewRequested && !preview && !previewError)}>{previewError ? 'ลองตรวจอีกครั้ง' : currentPreview ? 'ตรวจข้อมูลอีกครั้ง' : 'ตรวจข้อมูลก่อนสรุป'}</button></div>
              {previewRequested && !preview && !previewError && <p role="status" className="sum-muted">กำลังเตรียมข้อมูล</p>}
              {previewError && <Notice>{previewError}</Notice>}
              {previewRequested && preview && preview.run_id === runId && String(preview.brand_id) === brandId && <div className="cmp-source" role="status">
                <p>โมเดลที่เลือก: {preview.model} · สูงสุด {preview.max_requests} คำขอต่อแบรนด์</p>
                <p>เพดาน output รวม thinking: {preview.max_output_tokens.toLocaleString()} tokens ต่อคำขอ · ค่าใช้จ่ายขึ้นอยู่กับการใช้งานจริง</p>
                <p>ข้อมูลอันดับคลิป {preview.observation_count} รายการ · คลิปไม่ซ้ำ {preview.clip_count} รายการ · คลิปที่มีรายงาน Gemini {preview.analyzed_clip_count} รายการ</p>
                {preview.team_result_count != null && <p>{preview.team_result_count
                  ? `ผลทดลองของทีม ${preview.team_result_count} คลิป · feedback จะถูกส่งให้ AI อ่านด้วย` : 'ยังไม่มี feedback จากคลิปที่เชื่อมกับรายงานของแบรนด์นี้'}</p>}
                <p className="sum-muted">การตรวจข้อมูลนี้ยังไม่มีการส่งคำขอ Gemini</p>
                {preview.run_active && <p>รอบนี้ยังทำงานอยู่ ข้อมูลอาจเปลี่ยนก่อนสร้างสรุป</p>}
                {preview.warnings.length > 0 && <ul>{preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
              </div>}
            </div>
            {statusError && <Notice>{statusError}</Notice>}
            {actionError && <Notice>{actionError}</Notice>}
            {status?.job && <p role="status" className="sum-box">สถานะงาน: <strong>{jobStatusNames[status.job.status] || status.job.status}</strong>
              {status.job.message && ` · ${status.job.message}`}</p>}
            {status?.job?.status === 'running' && <p className="sum-muted">หาก worker หยุดระหว่างประมวลผล งานจะไม่ถูกส่งซ้ำอัตโนมัติเพื่อป้องกันค่าใช้จ่ายซ้ำ</p>}
            <div className="cmp-actions" style={{ borderTop: 'var(--border)', paddingTop: 16, marginTop: 0 }}>
              {status?.saved_report && <button type="button" className="btn btn--primary" disabled={busy} onClick={() => viewReport(Number(brandId))}>
                <FileText aria-hidden="true" size={16} />&nbsp;ดูรายงานที่บันทึกไว้
              </button>}
              {operator && <button type="button" className={status?.saved_report ? 'btn' : 'btn btn--primary'} onClick={askStart}
                disabled={!currentPreview || !status || !!statusError || busy || !!activeJob || currentPreview.run_active || status.saved_report?.fingerprint === currentPreview.fingerprint}>
                {busy ? 'กำลังส่งงาน' : status?.saved_report ? 'สร้างรายงานใหม่' : 'สร้างสรุปแบรนด์'}
              </button>}
              {operator && activeJob && <button type="button" className="btn" disabled={busy} onClick={askCancel}>ยกเลิกงาน</button>}
            </div>
            {currentPreview && status?.saved_report?.fingerprint === currentPreview.fingerprint && <p className="sum-muted">มีรายงานตรงกับข้อมูลนี้แล้ว ระบบจะไม่ส่งคำขอซ้ำ</p>}
            {!operator && <p className="sum-muted">เฉพาะผู้ดูแลที่เริ่มสร้างรายงานได้</p>}
          </div>
        </>}
      </dialog>
      <SavedSummaryList />
      {operator && <HomeInsightManagement />}
    </div>

    {selectedBrand && status?.saved_report && <section ref={reportSection} id="saved-brand-summary" tabIndex={-1} style={{ outline: 'none', paddingBottom: 56 }} aria-labelledby="saved-summary-title">
      <div className="sum-report-head">
        <div style={{ minWidth: 0 }}>
          <h2 id="saved-summary-title">{selectedBrand.name}</h2>
          <p>โมเดล: {status.saved_report.model} · {status.saved_report.source === 'automationflow' ? 'AutomationFlow' : 'ShugarVibe Sight'}</p>
        </div>
        {viewingReport
          ? <button type="button" className="btn" onClick={returnToBrands}><ArrowLeft aria-hidden="true" size={16} />&nbsp;กลับไปเลือกแบรนด์</button>
          : <a className="btn" href="#summary-run"><ArrowLeft aria-hidden="true" size={16} />&nbsp;กลับไปเลือกแบรนด์</a>}
      </div>
      <div className="sum-report-grid">
        <article className="sum-article" aria-label="เนื้อหารายงาน">
          {statusError && <Notice>ตรวจรายงานล่าสุดไม่สำเร็จ: {statusError} · กำลังแสดงรายงานเดิมที่โหลดไว้</Notice>}
          <div><button type="button" className="btn" onClick={() => setStatusVersion((value) => value + 1)}>ตรวจรายงานล่าสุด</button></div>
          <Notice tone="warn">รายงานสร้างโดย AI โปรดตรวจตัวเลข ข้ออ้างอิง และรายละเอียดคลิปกับข้อมูลต้นทางก่อนนำไปใช้ ข้อเสนอแนะเป็นสมมติฐาน ไม่ใช่ผลทดลอง</Notice>
          <PageErrorBoundary key={status.saved_report.id}>
            <Suspense fallback={<Loading label="กำลังโหลดเนื้อหารายงาน" />}>
              <BrandSummaryReport report={status.saved_report.report} />
            </Suspense>
          </PageErrorBoundary>
        </article>
        <FeedbackRoadmap reportId={status.saved_report.id} />
      </div>
    </section>}
  </div>;
}
