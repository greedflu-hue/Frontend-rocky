import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { amount } from '../../lib/clipMetrics';
import { ClipMeta } from '../clips/ClipMeta';
import { errorMessage, formatDate } from '../../lib/presentation';
import type { CompetitorClip, CompetitorClipPage } from './tracking';
import { Select } from '../../components/Select';
import { Loading } from '../../components/Loading';

const MAX_COMPARE = 4;

export function CompetitorClipPicker({ onChoose, onClose }: {
  onChoose: (clip: CompetitorClip) => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<CompetitorClipPage>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [brand, setBrand] = useState('');
  const [draftQuery, setDraftQuery] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [compared, setCompared] = useState<CompetitorClip[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (brand) params.set('brand', brand);
    if (query) params.set('q', query);
    setLoading(true);
    setError('');
    api<CompetitorClipPage>('jsw/tracking/competitor-clips/?' + params, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [brand, page, query]);

  function toggleCompared(clip: CompetitorClip) {
    setCompared((current) => current.some((item) => item.clip_id === clip.clip_id)
      ? current.filter((item) => item.clip_id !== clip.clip_id)
      : current.length < MAX_COMPARE ? [...current, clip] : current);
  }

  function applySearch() {
    setQuery(draftQuery.trim());
    setPage(1);
  }

  return <section className={`${panelStyles} grid gap-4 p-4`} aria-labelledby="competitor-picker-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 id="competitor-picker-title" className="font-semibold">เลือกจากคลิปที่เก็บจากแบรนด์</h3>
        <p className="mt-1 text-xs leading-5 text-muted">
          เลือกคลิปที่จะใช้ยอดเป็นตัวเทียบกับคลิปใหม่ ติ๊ก “เทียบ” เพื่อดูพร้อมกันได้สูงสุด {MAX_COMPARE} คลิปเพื่อเปรียบเทียบข้อมูลล่าสุด
        </p>
      </div>
      <Button onClick={onClose}>ปิด</Button>
    </div>

    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,auto)_auto]">
      <label className="grid gap-1 text-xs font-semibold">
        ค้นหาคลิปหรือแบรนด์
        <input type="search" value={draftQuery} onChange={(event) => setDraftQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); applySearch(); }
          }} maxLength={150} className={controlStyles} placeholder="ชื่อคลิป ครีเอเตอร์ หรือแบรนด์" />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        แบรนด์
        <Select value={brand} onChange={(event) => { setBrand(event.target.value); setPage(1); }} className={controlStyles}>
          <option value="">ทุกแบรนด์</option>
          {data?.brands.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </label>
      <Button className="self-end" onClick={applySearch}>ค้นหา</Button>
    </div>

    {error && <Alert>โหลดคลิปจากข้อมูลแบรนด์ไม่สำเร็จ: {error}</Alert>}
    {!error && loading && <Loading label="กำลังโหลดคลิป" size="inline" />}
    {!error && !loading && data?.results.length === 0 && <p role="status" className="text-sm text-muted">ไม่พบคลิปที่เลือกได้</p>}
    {!error && data?.results.length ? <ul className="grid max-h-[34rem] gap-3 overflow-y-auto sm:grid-cols-2" aria-busy={loading}>
      {data.results.map((clip) => {
        const checked = compared.some((item) => item.clip_id === clip.clip_id);
        return <li key={clip.clip_id} className="rounded-xl border border-line bg-paper p-3">
          <div className="flex items-start justify-between gap-3">
            <label className="flex items-start gap-2 text-xs font-semibold">
              <input type="checkbox" checked={checked}
                disabled={!checked && compared.length >= MAX_COMPARE}
                onChange={() => toggleCompared(clip)} className="mt-0.5 accent-primary"
                aria-label={`เปรียบเทียบ ${clip.brand} ${clip.title || clip.video_id}`} />
              เทียบ
            </label>
            <span className="rounded-full bg-canvas px-2 py-1 text-xs font-semibold text-muted">{clip.brand}</span>
          </div>
          <p className="mt-2 line-clamp-2 text-sm font-semibold leading-[1.7]">{clip.title || `คลิป ${clip.video_id}`}</p>
          <ClipMeta clip={clip} />
          <p className="mt-1 text-xs text-muted">{clip.creator || 'ไม่ระบุครีเอเตอร์'} · เก็บข้อมูล {formatDate(clip.taken_at)}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div><dt className="text-muted">ยอดวิว</dt><dd className="font-semibold">{amount(clip.views, 'วิว')}</dd></div>
            <div><dt className="text-muted">ยอดขาย</dt><dd className="font-semibold">{amount(clip.sales, 'ชิ้น')}</dd></div>
            <div><dt className="text-muted">รายได้</dt><dd className="font-semibold">{amount(clip.revenue)}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {clip.already_tracked
              ? <span className="text-xs font-semibold text-muted">ติดตามอยู่แล้ว</span>
              : <Button variant="primary" onClick={() => onChoose(clip)}>ใช้เป็นตัวเทียบ</Button>}
            {!clip.tiktok_url && <span className="text-xs text-muted">ไม่มีลิงก์เต็มในข้อมูลเดิม</span>}
          </div>
        </li>;
      })}
    </ul> : null}

    {compared.length > 1 && <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[560px] text-left text-xs">
        <caption className="px-3 py-2 text-left font-semibold">เปรียบเทียบข้อมูลล่าสุด · เวลาที่เก็บอาจต่างกัน</caption>
        <thead className="bg-canvas text-muted"><tr>
          <th className="p-2">แบรนด์ / คลิป</th><th className="p-2">เก็บเมื่อ</th>
          <th className="p-2">วิว</th><th className="p-2">ยอดขาย (ชิ้น)</th><th className="p-2">รายได้ (บาท)</th>
        </tr></thead>
        <tbody>{compared.map((clip) => <tr key={clip.clip_id} className="border-t border-line">
          <td className="p-2"><span className="font-semibold">{clip.brand}</span><br />{clip.title || clip.video_id}</td>
          <td className="p-2">{formatDate(clip.taken_at)}</td><td className="p-2">{amount(clip.views, 'วิว')}</td>
          <td className="p-2">{amount(clip.sales, 'ชิ้น')}</td><td className="p-2">{amount(clip.revenue)}</td>
        </tr>)}</tbody>
      </table>
    </div>}

    {data && data.count > data.page_size && <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
      <span>{data.count.toLocaleString('th-TH')} คลิป · หน้า {data.page}</span>
      <div className="flex gap-2">
        <Button disabled={loading || page <= 1} onClick={() => setPage((current) => current - 1)}>ก่อนหน้า</Button>
        <Button disabled={loading || page * data.page_size >= data.count} onClick={() => setPage((current) => current + 1)}>ถัดไป</Button>
      </div>
    </div>}
  </section>;
}
