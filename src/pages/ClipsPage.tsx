import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { api, type ClipPage } from '../api';
import { Alert } from '../components/Alert';
import { ClipFilters } from '../features/clips/ClipFilters';
import { ClipPagination } from '../features/clips/ClipPagination';
import { ClipGallery } from '../features/clips/ClipGallery';
import { errorMessage } from '../lib/presentation';
import { emptyStyles, panelStyles } from '../components/uiStyles';
import '../styles/retro-library.css';
import { Loading, SkeletonCards } from '../components/Loading';

export function ClipsPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<ClipPage>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const query = params.toString();
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    api<ClipPage>('clips/?' + query, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query]);

  function filter(key: string, value: string) {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  }

  const search = params.get('q') || '';
  return <div className="home-wrap clips-page">
    <header className="library-head">
      <div className="library-head__copy">
        <span className="eyebrow">SHUGARVIBE SIGHT · CLIP ARCHIVE</span>
        <h1>คลังคลิป</h1>
        <p>สำรวจคลิปที่เก็บไว้ ค้นหาเรื่องราวของแต่ละแบรนด์ และเปิดดูรายละเอียดได้ในที่เดียว</p>
        <a className="btn library-head__export" href={'/api/clips/export/?' + query}><Download size={16} aria-hidden="true" />ส่งออก CSV</a>
      </div>
      <div className="library-head__stamp library-head__stamp--clips" aria-hidden="true"><span>02</span><strong>YOUR<br />CLIP FILES</strong></div>
    </header>
    <section className={panelStyles + ' clips-library'}>
      <header className="library-section-head"><div><span className="eyebrow">01 · FIND YOUR CLIPS</span>
        <h2>ค้นหาในคลัง</h2><p>เลือกแบรนด์หรือค้นหาจากข้อมูลที่บันทึกไว้</p></div>
        <span className="tag tag--top">{error ? 'โหลดไม่สำเร็จ' : data && !loading ? `${data.count.toLocaleString('th-TH')} รายการ` : 'LOADING'}</span>
      </header>
      <ClipFilters query={search} brand={params.get('brand') || ''} brands={data?.brands ?? []}
        hasRunFilter={params.has('run')} onSearch={(value) => filter('q', value)}
        onBrandChange={(value) => filter('brand', value)} onClearRun={() => filter('run', '')} />
      {error && <Alert>{error}</Alert>}
      {!error && <div aria-busy={loading}>
        {data?.results.length ? <ClipGallery items={data.results} backTo={'/clips?' + query} /> :
          loading ? <><Loading label="กำลังโหลดคลิป" size="inline" /><SkeletonCards /></>
            : <p className={emptyStyles} role="status">ไม่พบคลิปสำหรับตัวกรองนี้</p>}
        {data && <ClipPagination data={data} loading={loading} onPageChange={(value) => filter('page', String(value))} />}
      </div>}
    </section>
  </div>;
}
