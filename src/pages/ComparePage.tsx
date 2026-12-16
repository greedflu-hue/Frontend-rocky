import { Globe, Package, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';
import type { BrandProduct, HomeBrand } from '../features/home/BrandTable';
import type { HomeTheme } from '../features/home/ThemeTable';
import { durationRange, durationText } from '../lib/clipMetrics';
import { percent, shortNumber } from '../features/home/homeTable';
import { featuredBrands } from '../lib/featuredBrands';
import { errorMessage, formatDate } from '../lib/presentation';
import '../styles/sv-compare.css';

type Overview = { brands: HomeBrand[] };
type Themes = { themes: HomeTheme[] };

const MAX = 3;
const cacheKey = 'shugarvibe-home:brands';
const confidence = { high: 'แหล่งข้อมูลตรงกัน', medium: 'ข้อมูลบางส่วนไม่ตรงกัน', low: 'ยังยืนยันไม่ได้' };

/** Items sold per 1,000 views, only when every clip has both numbers. */
function conversion(brand: HomeBrand): number | null {
  const { average_views: views, sales_total: sales, views_count, sales_count, clip_count } = brand;
  if (!views || sales == null || !clip_count || views_count !== clip_count || sales_count !== clip_count) return null;
  return sales * 1000 / (views * views_count);
}

type Metric = { label: string; hint?: string; count?: (brand: HomeBrand) => number; value: (brand: HomeBrand) => number | null; show: (value: number) => string; neutral?: boolean; note?: (brand: HomeBrand) => string };
const metrics: Metric[] = [
  { label: 'วิวเฉลี่ยต่อคลิป', value: (b) => b.average_views, count: (b) => b.views_count, show: (v) => `${shortNumber(v)} วิว` },
  { label: 'ยอดขายรวม', value: (b) => b.sales_total, count: (b) => b.sales_count, show: (v) => `${Math.round(v).toLocaleString('th-TH')} ชิ้น` },
  { label: 'รายได้รวม', value: (b) => b.revenue_total ?? null, count: (b) => b.revenue_count ?? 0, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ขายได้ต่อ 1,000 วิว', value: conversion, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 1 })} ชิ้น` },
  { label: 'ความยาวคลิปเฉลี่ย', hint: 'ไม่ใช่เวลาที่คนดู', value: (b) => b.average_seconds ?? null, count: (b) => b.seconds_count ?? 0, show: durationText, neutral: true, note: (b) => durationRange(b.shortest_seconds, b.longest_seconds) },
  { label: 'คลิปทั้งหมด', value: (b) => b.clip_count, show: (v) => `${v.toLocaleString('th-TH')} คลิป` },
  { label: 'วิเคราะห์แล้ว', value: (b) => b.clip_count ? percent(b.analyzed_count, b.clip_count) : null, show: (v) => `${v}%` },
];

const productMetrics: { label: string; value: (product: BrandProduct) => number | null; show: (value: number) => string }[] = [
  { label: 'รายได้สินค้าหลัก', value: (p) => p.revenue, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ขายได้', value: (p) => p.units_sold, show: (v) => `${shortNumber(v)} ชิ้น` },
  { label: 'รายได้จากวิดีโอ', value: (p) => p.video_share, show: (v) => `${v}%` },
  { label: 'คอนเวอร์ชันของครีเอเตอร์', value: (p) => p.creator_conversion, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%` },
];
const top = (brand: HomeBrand) => brand.products?.[0];

function readCache(): Overview | undefined {
  try { return JSON.parse(sessionStorage.getItem(cacheKey) ?? 'null') ?? undefined; } catch { return undefined; }
}

export function ComparePage() {
  const [overview, setOverview] = useState<Overview | undefined>(readCache);
  const [themes, setThemes] = useState<HomeTheme[]>();
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => {
      setOverview(result); setError('');
      try { sessionStorage.setItem(cacheKey, JSON.stringify(result)); } catch { /* storage full */ }
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);

  const brands = useMemo(() => {
    const rank = (name: string) => { const index = featuredBrands.indexOf(name.toLocaleLowerCase()); return index < 0 ? 99 : index; };
    return [...(overview?.brands ?? [])].sort((a, b) => rank(a.brand_name) - rank(b.brand_name) || a.brand_name.localeCompare(b.brand_name));
  }, [overview]);

  const chosenIds = useMemo(() => {
    const fromUrl = (params.get('brands') ?? '').split(',').map(Number).filter((id) => brands.some((brand) => brand.brand_id === id));
    if (fromUrl.length) return fromUrl.slice(0, MAX);
    return brands.slice(0, 2).map((brand) => brand.brand_id);
  }, [params, brands]);
  const chosen = chosenIds.map((id) => brands.find((brand) => brand.brand_id === id)!).filter(Boolean);
  const setChosen = (ids: number[]) => setParams({ brands: ids.join(',') }, { replace: true });

  const names = chosen.map((brand) => brand.brand_name).join(',');
  useEffect(() => {
    if (!names) return;
    const controller = new AbortController();
    setThemes(undefined);
    api<Themes>(`home/themes/?brands=${encodeURIComponent(names)}`, { signal: controller.signal })
      .then((result) => setThemes(result.themes)).catch(() => { if (!controller.signal.aborted) setThemes([]); });
    return () => controller.abort();
  }, [names]);

  /** Each theme's clips from this brand only, so the count belongs to the column it sits in. */
  const themesFor = (brand: HomeBrand) => {
    const own = (name: string) => name.toLocaleLowerCase() === brand.brand_name.toLocaleLowerCase();
    return (themes ?? []).map((theme) => ({ name: theme.name, count: theme.clips.filter((clip) => clip.sources.some((source) => own(source.brand_name))).length }))
      .filter((theme) => theme.count > 0).sort((a, b) => b.count - a.count).slice(0, 3);
  };

  if (!overview) return <section className="home-wrap sv-compare">{error ? <p className="sv-compare__error">{error}</p> : <Loading label="กำลังโหลดแบรนด์" />}</section>;

  const columns = { '--cols': chosen.length } as CSSProperties;
  const row = (label: string, cell: (brand: HomeBrand) => ReactNode) => <div className="sv-compare__row" style={columns}>
    <h3>{label}</h3>
    {chosen.map((brand) => <div key={brand.brand_id} className="sv-compare__cell">{cell(brand)}</div>)}
  </div>;
  const empty = <span className="sv-compare__none">ยังไม่มีข้อมูล</span>;
  const list = (items: ReactNode[] | undefined) => items && items.length ? <ul>{items.slice(0, 3).map((item, index) => <li key={index}>{item}</li>)}</ul> : empty;

  return <section className="home-wrap sv-compare" aria-labelledby="compare-title">
    <header className="sv-compare__intro">
      <div><p className="sv-compare__eyebrow">COMPARE</p>
        <h1 id="compare-title">เปรียบเทียบแบรนด์</h1></div>
      <p>เทียบได้สูงสุด {MAX} แบรนด์ · ตัวเลข ตัวตนแบรนด์ และวิธีเล่าเรื่องในคลิป</p>
    </header>

    <div className="sv-compare__heads" style={columns}>
      <div className="sv-compare__corner">
        {chosen.length < MAX && brands.length > chosen.length && <button type="button" className="sv-compare__add"
          onClick={() => setChosen([...chosenIds, brands.find((brand) => !chosenIds.includes(brand.brand_id))!.brand_id])}>
          <Plus size={15} /> เพิ่มแบรนด์</button>}
      </div>
      {chosen.map((brand, index) => <div key={brand.brand_id} className="sv-compare__head">
        <div className="sv-compare__pick">
          <Select aria-label={`แบรนด์ที่ ${index + 1}`} value={String(brand.brand_id)}
            onChange={(event) => setChosen(chosenIds.map((id, at) => at === index ? Number(event.target.value) : id))}>
            {(['แบรนด์หลัก', 'แบรนด์อื่น'] as const).map((group) => <optgroup key={group} label={group}>
              {brands.filter((option) => featuredBrands.includes(option.brand_name.toLocaleLowerCase()) === (group === 'แบรนด์หลัก'))
                .map((option) => <option key={option.brand_id} value={String(option.brand_id)}
                  disabled={option.brand_id !== brand.brand_id && chosenIds.includes(option.brand_id)}>{option.brand_name}</option>)}
            </optgroup>)}
          </Select>
          {chosen.length > 2 && <button type="button" className="sv-compare__remove" aria-label={`เอา ${brand.brand_name} ออก`}
            onClick={() => setChosen(chosenIds.filter((id) => id !== brand.brand_id))}><X size={14} /></button>}
        </div>
        <p>{brand.run_date ? `รอบ ${formatDate(brand.run_date)}` : 'ยังไม่มีรอบ'} · <Link to={'/clips?' + new URLSearchParams({ brand: brand.brand_name, ...(brand.run_id && { run: brand.run_id }) })}>ดูคลิป</Link></p>
      </div>)}
    </div>

    <section className="sv-compare__group">
      <h2>ตัวเลขสำคัญ</h2>
      {metrics.map((metric) => {
        const values = chosen.map(metric.value);
        const best = Math.max(...values.filter((value): value is number => value != null));
        const top = values.filter((value) => value === best).length === 1 && chosen.length > 1 && !metric.neutral ? best : null;
        return <div key={metric.label} className="sv-compare__row" style={columns}>
          <h3>{metric.label}{metric.hint && <small>{metric.hint}</small>}</h3>
          {chosen.map((brand, index) => {
            const value = values[index];
            const count = metric.count?.(brand);
            return <div key={brand.brand_id} className="sv-compare__cell sv-compare__number" data-best={value != null && value === top || undefined}>
              {value == null ? empty : <strong>{metric.show(value)}</strong>}
              {value != null && metric.note?.(brand) && <small>{metric.note(brand)}</small>}
              {value != null && count != null && count < brand.clip_count && <small>ไม่ครบ · จาก {count}/{brand.clip_count} คลิป</small>}
              {value != null && value === top && <span className="sv-compare__badge">สูงสุด</span>}
              {value != null && best > 0 && !metric.neutral && <span className="sv-compare__bar"><i style={{ width: `${Math.max(3, value / best * 100)}%` }} /></span>}
            </div>;
          })}
        </div>;
      })}
    </section>

    <section className="sv-compare__group">
      <h2><Globe size={18} aria-hidden="true" /> ตัวตนแบรนด์ <small>จากข้อมูลออนไลน์</small></h2>
      {row('แบรนด์นี้คือ', (brand) => brand.profile?.character ? <p className="sv-compare__lead sv-compare__clamp">{brand.profile.character}</p> : empty)}
      {row('จุดแข็ง', (brand) => list(brand.profile?.strengths))}
      {row('ทำไมคนเลือก', (brand) => brand.profile?.why ? <p className="sv-compare__clamp">{brand.profile.why}</p> : empty)}
      {row('ความน่าเชื่อถือของข้อมูล', (brand) => brand.profile
        ? <span className="sv-compare__trust" data-confidence={brand.profile.confidence}>{confidence[brand.profile.confidence]}</span> : empty)}
    </section>

    <section className="sv-compare__group">
      <h2>กลยุทธ์คอนเทนต์ <small>จากการวิเคราะห์คลิป</small></h2>
      {row('สรุปในประโยคเดียว', (brand) => brand.analysis?.headline ? <p className="sv-compare__lead sv-compare__clamp">{brand.analysis.headline}</p> : empty)}
      {row('จุดขายที่พูดถึงบ่อย', (brand) => list(brand.analysis?.selling))}
      {row('วิธีเปิดคลิป', (brand) => list(brand.analysis?.hooks?.slice(0, 3).map(([text, count]) => <>{text} <small>{count} คลิป</small></>)))}
      {row('รูปแบบคลิป', (brand) => list(brand.analysis?.formats?.slice(0, 3).map(([text, count]) => <>{text} <small>{count} คลิป</small></>)))}
      {row('ลองทำต่อ', (brand) => brand.analysis?.tryNext ? <dl className="sv-compare__try">
        <dt>เปิด</dt><dd>{brand.analysis.tryNext.open}</dd>
        <dt>โชว์</dt><dd>{brand.analysis.tryNext.show}</dd>
        <dt>ปิด</dt><dd>{brand.analysis.tryNext.close}</dd></dl> : empty)}
    </section>

    <section className="sv-compare__group">
      <h2><Package size={18} aria-hidden="true" /> สินค้าที่ขายในคลิป <small>ยอดของสินค้าทุกช่องทาง 30 วันล่าสุด จาก Kalodata</small></h2>
      {row('สินค้าหลัก', (brand) => top(brand) ? <a className="sv-compare__product" href={top(brand)!.url} target="_blank" rel="noreferrer" title={top(brand)!.name}>
        {top(brand)!.image_url && <img src={top(brand)!.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <span><b>{top(brand)!.name}</b><small>{top(brand)!.category} · {top(brand)!.price} · ใช้ใน {top(brand)!.clip_count} คลิป</small></span>
      </a> : empty)}
      {productMetrics.map((metric) => {
        const values = chosen.map((brand) => top(brand) ? metric.value(top(brand)!) : null);
        const known = values.filter((value): value is number => value != null);
        const best = known.length ? Math.max(...known) : 0;
        const leader = known.length > 1 && values.filter((value) => value === best).length === 1 ? best : null;
        return <div key={metric.label} className="sv-compare__row" style={columns}>
          <h3>{metric.label}</h3>
          {chosen.map((brand, index) => {
            const value = values[index];
            return <div key={brand.brand_id} className="sv-compare__cell sv-compare__number" data-best={value != null && value === leader || undefined}>
              {value == null ? empty : <strong>{metric.show(value)}</strong>}
              {value != null && value === leader && <span className="sv-compare__badge">สูงสุด</span>}
            </div>;
          })}
        </div>;
      })}
      {row('จุดขายของสินค้า', (brand) => list(top(brand)?.selling_points))}
      {row('สินค้าอื่นในคลิป', (brand) => list((brand.products ?? []).slice(1, 4).map((product) =>
        <><span className="sv-compare__clamp1">{product.name}</span> <small>{product.clip_count} คลิป</small></>)))}
    </section>

    <section className="sv-compare__group">
      <h2>ธีมคลิปที่ใช้บ่อย</h2>
      {row('3 ธีมแรก', (brand) => themes === undefined ? <span className="sv-compare__none">กำลังโหลด…</span>
        : list(themesFor(brand).map((theme) => <>{theme.name} <small>{theme.count} คลิป</small></>)))}
    </section>
  </section>;
}
