import { useEffect, useRef, useState } from 'react';
import { api, post, type Run, type Runs, type RunRequest } from '../api';
import { Alert } from '../components/Alert';
import { Toast } from '../components/Toast';
import { RunHistory } from '../features/runs/RunHistory';
import { RunOverview } from '../features/runs/RunOverview';
import { RunSchedule } from '../features/runs/RunSchedule';
import { StopRunDialog } from '../features/runs/StopRunDialog';
import { errorMessage, formatDate } from '../lib/presentation';
import { RunSelectionForm } from '../features/runs/RunSelectionForm';
import '../styles/retro-library.css';

export function RunsPage({ operator }: { operator: boolean }) {
  const [data, setData] = useState<Runs>();
  const [failure, setFailure] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [stopRun, setStopRun] = useState<Run | null>(null);
  const [deleteRun, setDeleteRun] = useState<Run | null>(null);
  const requestId = useRef<{ key: string; id: string } | undefined>(undefined);
  const requestVersion = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      const version = requestVersion.current;
      let delay = 8000;
      try {
        const result = await api<Runs>('runs/', { signal: controller.signal });
        delay = result.runs.some((run) => run.active) ? 4000 : 15000;
        if (!controller.signal.aborted && version === requestVersion.current) { setData(result); setFailure(''); }
      } catch (error) {
        if (!controller.signal.aborted && version === requestVersion.current) setFailure(errorMessage(error));
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, delay);
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);

  async function act(action: 'start' | 'stop' | 'retry-sync' | 'resume-missing' | 'delete', run?: Run, selection?: RunRequest) {
    const version = ++requestVersion.current;
    setBusy(action);
    setActionError('');
    try {
      if (action === 'start' && selection) {
        const key = JSON.stringify(selection);
        if (requestId.current?.key !== key) requestId.current = { key, id: crypto.randomUUID() };
        await post('runs/start/', { request_id: requestId.current.id, ...selection });
        requestId.current = undefined;
      } else if (run) {
        await post('runs/' + run.id + '/' + action + '/');
        if (action === 'delete') {
          setData((current) => current && { ...current, runs: current.runs.filter((item) => item.id !== run.id) });
        }
      }
      const result = await api<Runs>('runs/');
      if (version === requestVersion.current) setData(result);
    } catch (error) { setActionError(errorMessage(error)); }
    finally { setBusy(''); }
  }

  const active = data?.runs.find((run) => run.active);
  const featured = active || data?.runs[0];

  return <div className="home-wrap run-page">
    <header className="library-head">
      <div className="library-head__copy">
        <h1>รอบการทำงาน</h1>
        <p>จัดแบรนด์ เลือกข้อมูล และติดตามทุกขั้นตอนของการทำงานในที่เดียว</p>
      </div>
      <div className="library-head__stamp" aria-hidden="true"><span>01</span><strong>READY<br />TO WORK</strong></div>
    </header>
    {failure && <Alert>{failure}</Alert>}
    {actionError && <Alert>{actionError}</Alert>}
    <RunSelectionForm brands={data?.saved_brands} operator={operator} startBusy={busy === 'start'}
      disabled={!data || !!busy || !!active} onStart={(selection) => void act('start', undefined, selection)}
      onSaved={(brand) => {
        requestVersion.current += 1;
        setData((current) => {
          if (!current) return current;
          const exists = current.saved_brands.some((item) => item.id === brand.id);
          return { ...current, saved_brands: exists
            ? current.saved_brands.map((item) => item.id === brand.id ? brand : item)
            : [...current.saved_brands, brand] };
        });
      }}
      onRemoved={(ids) => {
        requestVersion.current += 1;
        setData((current) => current && {
          ...current, saved_brands: current.saved_brands.filter((brand) => !ids.includes(brand.id)),
        });
      }} />
    <RunOverview featured={featured} workerOnline={data?.worker_online} savedBrands={data?.saved_brands} />
    <RunSchedule data={data} operator={operator} onSaved={(schedule) => {
      requestVersion.current += 1;
      setData((current) => current && { ...current, schedule });
      setNotice(schedule.enabled ? 'บันทึกเวลาดึงข้อมูลแล้ว' : 'ปิดการดึงอัตโนมัติแล้ว');
    }} />
    <RunHistory runs={data?.runs} operator={operator} busy={!!busy} hasActive={!!active}
      onStop={setStopRun} onRetry={(run) => void act('retry-sync', run)}
      onResume={(run) => void act('resume-missing', run)} onDelete={setDeleteRun} />
    <StopRunDialog open={!!stopRun || !!deleteRun} action={deleteRun ? 'delete' : 'stop'}
      runLabel={deleteRun ? formatDate(deleteRun.created_at) : undefined}
      onClose={() => { setStopRun(null); setDeleteRun(null); }}
      onConfirm={() => {
        if (deleteRun) void act('delete', deleteRun);
        else if (stopRun) void act('stop', stopRun);
        setStopRun(null);
        setDeleteRun(null);
      }} />
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}
