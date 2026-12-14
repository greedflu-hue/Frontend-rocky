import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { errorMessage } from '../../lib/presentation';
import { homeInsightSource, homeInsightStatus } from './homeInsightStatus';
import { Select } from '../../components/Select';

type Brand = {
  brand_id: number; brand_name: string; fingerprint: string | null;
  status: string; message: string; job_id: string | null;
  highlight: string; source_label: string;
};
type Overview = { brands: Brand[]; model: string; max_output_tokens: number };
const featured = [
  'skintificth', 'her hyness', 'jungsaemmool', 'oukeya', 'time phoria', '3ce',
  'mediheal', 'thedailypal', 'torriden thailand', 'cosrx thailand official',
];

export function HomeInsightManagement() {
  const [open, setOpen] = useState(false);
  const [overview, setOverview] = useState<Overview>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scope, setScope] = useState<'featured' | 'all'>('featured');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) { setOverview(result); setError(''); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, [open, attempt]);

  useEffect(() => {
    if (!open || !overview?.brands.some((brand) => ['queued', 'running'].includes(brand.status))) return;
    const timer = window.setTimeout(() => setAttempt((value) => value + 1), 10000);
    return () => window.clearTimeout(timer);
  }, [open, overview]);

  const ready = (overview?.brands || []).filter((brand) =>
    brand.fingerprint && ['ready', 'failed'].includes(brand.status)
      && (scope === 'all' || featured.includes(brand.brand_name.toLocaleLowerCase()))).sort((a, b) => {
    const ai = featured.indexOf(a.brand_name.toLocaleLowerCase());
    const bi = featured.indexOf(b.brand_name.toLocaleLowerCase());
    return (ai < 0 ? featured.length : ai) - (bi < 0 ? featured.length : bi)
      || a.brand_name.localeCompare(b.brand_name);
  });
  const batch = ready.slice(0, 50);
  const active = overview?.brands.filter((brand) => ['queued', 'running'].includes(brand.status)) || [];
  const failed = overview?.brands.filter((brand) => ['failed', 'error'].includes(brand.status)) || [];
  const missing = overview?.brands.filter((brand) => brand.status === 'needs_analysis'
    && (scope === 'all' || featured.includes(brand.brand_name.toLocaleLowerCase()))) || [];

  async function submit() {
    if (!overview || !batch.length) return;
    if (!window.confirm(`สร้างสรุป ${batch.length} แบรนด์ (${batch.map((brand) => brand.brand_name).join(', ')}) ด้วย Gemini รุ่น ${overview.model} สูงสุด ${batch.length} คำขอ (output รวม thinking สูงสุด ${overview.max_output_tokens.toLocaleString()} tokens ต่อคำขอ) อาจมีค่าใช้จ่าย ยืนยันหรือไม่?`)) return;
    setBusy(true);
    setError('');
    try {
      await post('home/brand-insights/start/', { confirm: true, items: batch.map((brand) => ({
        brand_id: brand.brand_id, fingerprint: brand.fingerprint,
      })) });
      setAttempt((value) => value + 1);
    } catch (failure) { setError(`ส่งงานไม่สำเร็จ: ${errorMessage(failure)} กรุณาตรวจข้อมูลใหม่`); }
    finally { setBusy(false); }
  }

  async function cancel(brand: Brand) {
    if (!brand.job_id || !window.confirm(`ยกเลิกงานของ ${brand.brand_name}? งานที่เริ่มแล้วอาจมีค่าใช้จ่าย`)) return;
    setBusy(true);
    setError('');
    try {
      await post(`home/brand-insights/${brand.job_id}/cancel/`, { confirm: true });
      setAttempt((value) => value + 1);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <details className="sum-panel" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>จัดการสรุปสั้นหน้าแรก</summary>
    <p className="sum-muted">ตรวจแบรนด์ทั้งหมดโดยไม่เรียก AI แล้วส่งเฉพาะแบรนด์ที่ข้อมูลใหม่หรือสรุปไม่สำเร็จเมื่อยืนยัน
      แบรนด์หลัก 10 แบรนด์เรียงก่อน · แบรนด์ที่ยังไม่มีบทวิเคราะห์คลิปต้องเก็บและวิเคราะห์คลิปก่อน
      งานใหม่ต้องใช้ worker ที่อัปเดตแล้ว</p>
    {error && <div className="alert alert--error" role="alert">{error}</div>}
    {!overview && !error && <p role="status">กำลังตรวจข้อมูล</p>}
    {overview && <>
      <label htmlFor="home-insight-scope">ขอบเขตการสรุป </label>
      <Select id="home-insight-scope" value={scope} disabled={busy}
        onChange={(event) => setScope(event.target.value === 'all' ? 'all' : 'featured')}>
        <option value="featured">10 แบรนด์หลัก</option>
        <option value="all">ทุกแบรนด์</option>
      </Select>
      <p>ทุกแบรนด์: รอคิว {active.filter((brand) => brand.status === 'queued').length} · กำลังสรุป {active.filter((brand) => brand.status === 'running').length} · ไม่สำเร็จ / ตรวจข้อมูลไม่สำเร็จ {failed.length}</p>
      <p>ในขอบเขตที่เลือก: พร้อมส่ง {ready.length} แบรนด์ · รอวิเคราะห์คลิป {missing.length}</p>
      {batch.length > 0 && <p className="sum-muted">ชุดถัดไป: {batch.map((brand) => brand.brand_name).join(', ')}</p>}
      {ready.length > 50 && <p className="sum-muted">ส่งครั้งละไม่เกิน 50 แบรนด์ โปรดตรวจและยืนยันชุดถัดไปภายหลัง</p>}
      <div className="cmp-actions">
        <button className="btn" type="button" disabled={busy} onClick={() => setAttempt((value) => value + 1)}>ตรวจข้อมูลใหม่</button>
        <button className="btn btn--primary" type="button" disabled={busy || !batch.length}
          onClick={() => void submit()}>สร้างสรุปชุดถัดไป {batch.length} แบรนด์</button>
      </div>
      {active.map((brand) => <p key={brand.brand_id}>{brand.brand_name}: {homeInsightStatus(brand.status)} · {homeInsightSource(brand.highlight, brand.source_label)}{' '}
        <button className="btn" type="button" disabled={busy} onClick={() => void cancel(brand)}>ยกเลิกงาน</button></p>)}
      {failed.map((brand) =>
        <p key={brand.brand_id} role="status">{brand.brand_name}: {homeInsightStatus(brand.status)} · {homeInsightSource(brand.highlight, brand.source_label)}
          {brand.message && <> · {brand.message}</>}</p>)}
      {missing.length > 0 && <p className="sum-muted">รอวิเคราะห์คลิป: {missing.map((brand) => brand.brand_name).join(', ')}</p>}
    </>}
  </details>;
}
