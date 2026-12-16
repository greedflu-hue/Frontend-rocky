import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, post, type Clip, type Report, type Observation } from '../api';
import { Alert } from '../components/Alert';
import { ClipMeta } from '../features/clips/ClipMeta';
import { ClipObservations } from '../features/clips/ClipObservations';
import { ClipReports } from '../features/clips/ClipReports';
import { ProductPanel } from '../features/clips/ProductPanel';
import { VideoPanel } from '../features/clips/VideoPanel';
import { TeamReportForm } from '../features/clips/TeamReportForm';
import { errorMessage } from '../lib/presentation';
import { textLinkStyles } from '../components/uiStyles';
import '../styles/retro-library.css';
import { Loading } from '../components/Loading';

export function ClipDetailPage({ operator }: { operator: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  const backTo = typeof state?.backTo === 'string' && state.backTo.startsWith('/clips?') ? state.backTo : '/clips';
  return <ClipDetail key={id} id={id} backTo={backTo} operator={operator} />;
}

function ClipDetail({ id, backTo, operator }: { id: string | undefined; backTo: string; operator: boolean }) {
  const [clip, setClip] = useState<Clip>();
  const [error, setError] = useState('');
  const version = useRef(0);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      const requestVersion = version.current;
      try {
        const result = await api<Clip>('clips/' + id + '/', { signal: controller.signal });
        if (!controller.signal.aborted && requestVersion === version.current) {
          setClip(result);
          setError('');
        }
      } catch (failure) {
        if (!controller.signal.aborted && requestVersion === version.current) setError(errorMessage(failure));
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 15000);
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [id]);


  function selectReport(value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('report', value);
      return next;
    }, { replace: true, state: { backTo } });
  }

  function addReport(report: Report) {
    version.current += 1;
    setClip((value) => value && { ...value, reports: [report, ...value.reports.filter((item) => item.id !== report.id)] });
    selectReport('report:' + report.id);
  }



  async function retryTikTokLink(item: Observation) {
    await post('runs/' + item.run_id + '/retry-tiktok-link/', { observation_id: item.id });
    version.current += 1;
    setClip((current) => current && {
      ...current,
      observations: current.observations.map((row) => row.id === item.id
        ? { ...row, tiktok_link_retry_active: true } : row),
    });
  }

  if (error && !clip) return <div className="home-wrap clip-detail"><Alert>{error}</Alert></div>;
  if (!clip) return <div className="home-wrap clip-detail"><Loading label="กำลังโหลดคลิป" /></div>;
  return <div className="home-wrap clip-detail">
    <Link className={`${textLinkStyles} clip-detail__back mb-3.5`} to={backTo}><ArrowLeft size={16} />คลังคลิป</Link>
    {error && <Alert>{error}</Alert>}
    <header className="clip-detail__head"><span className="eyebrow">CLIP ARCHIVE · DETAIL</span>
      <h1>{clip.title || 'คลิปไม่มีชื่อ'}</h1><p>{clip.creator || 'ไม่ระบุครีเอเตอร์'}</p><p><ClipMeta clip={clip} /></p></header>
    <div className="grid grid-cols-2 gap-5 max-[980px]:grid-cols-1">
      <div className="grid min-w-0 content-start gap-[18px]">
        <VideoPanel clipId={clip.id} hasVideo={clip.has_video} />
        <ProductPanel observations={clip.observations} />
        <ClipObservations observations={clip.observations} onRetryLink={operator ? retryTikTokLink : undefined} />
      </div>
      <div className="grid min-w-0 content-start gap-[18px]">
        <ClipReports reports={clip.reports} length={clip.duration_seconds} observations={clip.observations} value={params.get('report')} onChange={selectReport} />
        <TeamReportForm clipId={clip.id} onSave={addReport} />
      </div>
    </div>
  </div>;
}
