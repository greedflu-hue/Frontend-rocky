import { ChevronDown, Globe, Lightbulb, Package, PlayCircle, Send, Sparkles } from 'lucide-react';
import { Fragment, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { homeInsightSource } from '../brand-summary/homeInsightStatus';
import { formatDate } from '../../lib/presentation';
import { ProductList } from './ProductPreview';
import { DataBar, DetailRow, SkeletonRows, SortHeader, SortSelect, useFlipRows, StatusPill } from './HomeParts';
import { durationRange, durationText } from '../../lib/clipMetrics';
import '../../styles/clip-info.css';
import { barShare, nextSort, percent, shortNumber, rowStatus, sortRows, type SortState } from './homeTable';

export type HomeBrand = {
  brand_id: number; brand_name: string; run_id: string | null; run_date: string | null;
  status: string; message: string; fingerprint: string | null; job_id: string | null;
  source_label: string; source_url: string;
  highlight: string; idea: string; clips: { id: number; title: string }[];
  average_views: number | null; views_count: number; sales_total: number | null; sales_count: number;
  revenue_total?: number | null; revenue_count?: number;
  average_seconds?: number | null; shortest_seconds?: number | null; longest_seconds?: number | null; seconds_count?: number;
  clip_count: number; analyzed_count: number;
  analysis?: BrandAnalysis | null; job_created_at?: string | null; profile?: BrandProfile | null;
  products?: BrandProduct[];
  all_clips?: { id: number; title: string }[];
};

/** A product the brand's clips sell; revenue, units and conversion are the product's own over date_label, not the clip's. */
export type BrandProduct = {
  id: string; name: string; category: string; image_url: string; url: string; price: string;
  selling_points: string[]; date_label: string; clip_count: number;
  revenue: number | null; units_sold: number | null; creator_conversion: number | null; video_share: number | null;
  revenue_label: string; units_label: string;
  attributes: Record<string, string>; rating: string; commission: string; avg_price_label: string;
};

export type BrandProfile = {
  checked: string; confidence: 'high' | 'medium' | 'low'; character: string;
  strengths: string[]; why: string; caveat: string; sources: [string, string][];
};
/** Thai has no spaces between words but does between phrases: keep each phrase whole so lines break at a space. */
function phrases(text: string) {
  return text.split(/(\s+)/).map((part, index) => /\s/.test(part) ? part : <span key={index} className="lux-phrase">{part}</span>);
}

const confidenceLabels = { high: 'แหล่งข้อมูลตรงกัน', medium: 'ข้อมูลบางส่วนไม่ตรงกัน', low: 'ยังยืนยันไม่ได้' };

export type BrandAnalysis = {
  runDate: string; total: number; selling: string[]; headline: string;
  hooks?: [string, number][]; formats?: [string, number][];
  points: { text: string; count: number }[]; tryNext: { open: string; show: string; close: string };
};

type SortKey = 'name' | 'views' | 'sales' | 'revenue' | 'seconds' | 'coverage';
const COLUMNS = 9;
/** Nothing is wrong or in progress, so the row needs no status label. */
const quietStatuses = ['ready', 'complete', 'analyzed', 'cancelled'];

export function BrandTable({ brands, loading, featuredRank, onLine }: {
  brands: HomeBrand[]; loading: boolean; featuredRank: (name: string) => number; onLine: (brandId: number) => void;
}) {
  const [sort, setSort] = useState<SortState<SortKey>>(null);
  const [open, setOpen] = useState<number | null>(null);

  const rows = useMemo(() => {
    if (!sort) return brands;
    const value = {
      name: (brand: HomeBrand) => brand.brand_name,
      views: (brand: HomeBrand) => brand.average_views,
      sales: (brand: HomeBrand) => brand.sales_total,
      revenue: (brand: HomeBrand) => brand.revenue_total ?? null,
      seconds: (brand: HomeBrand) => brand.average_seconds ?? null,
      coverage: (brand: HomeBrand) => brand.clip_count ? brand.analyzed_count / brand.clip_count : null,
    }[sort.key];
    return sortRows(brands, value, sort.direction);
  }, [brands, sort]);
  const maxViews = Math.max(0, ...brands.map((brand) => brand.average_views ?? 0));
  const maxSales = Math.max(0, ...brands.map((brand) => brand.sales_total ?? 0));
  const maxRevenue = Math.max(0, ...brands.map((brand) => brand.revenue_total ?? 0));
  const leaderViews = maxViews > 0 ? brands.find((brand) => brand.average_views === maxViews)?.brand_id : undefined;
  const leaderSales = maxSales > 0 ? brands.find((brand) => brand.sales_total === maxSales)?.brand_id : undefined;
  const body = useFlipRows([...rows.map((brand) => brand.brand_id), open].join('|'));
  const onSort = (key: SortKey) => setSort((current) => nextSort(current, key, key === 'name' ? 'asc' : 'desc'));

  // The "main brand" tag only says something when other brands are on screen with them.
  const mixed = brands.some((brand) => featuredRank(brand.brand_name) < 0);

  return <><SortSelect sort={sort} onChange={setSort} columns={[
    { key: 'name', label: 'ชื่อแบรนด์', first: 'asc' }, { key: 'views', label: 'วิวเฉลี่ย/คลิป' }, { key: 'sales', label: 'ยอดขายรวม' },
    { key: 'revenue', label: 'รายได้รวม' }, { key: 'seconds', label: 'ความยาวคลิปเฉลี่ย' }, { key: 'coverage', label: 'วิเคราะห์แล้ว' },
  ]} />
  <div className="lux-table-wrap" role="region" aria-label="ตารางสรุปแบรนด์ เลื่อนแนวนอนได้" tabIndex={0}>
    <table className="lux-table lux-brand-table">
      <caption className="sr-only">สรุปแบรนด์: ยอดวิวเฉลี่ย ยอดขายรวม รายได้รวม ความยาวคลิปเฉลี่ย ความครอบคลุมของบทวิเคราะห์ และจุดเด่น กดแถวเพื่อดูไอเดียและคลิปอ้างอิง</caption>
      <colgroup><col className="c-rank" /><col className="c-brand" /><col className="c-num" /><col className="c-num" /><col className="c-num" /><col className="c-num" />
        <col className="c-cover" /><col className="c-text" /><col className="c-toggle" /></colgroup>
      <thead><tr>
        <th scope="col" className="lux-rank-head"><span className="sr-only">ลำดับ</span>#</th>
        <SortHeader label="แบรนด์" column="name" sort={sort} onSort={onSort} hint="เรียงตามชื่อแบรนด์" />
        <SortHeader label="วิวเฉลี่ย/คลิป" column="views" sort={sort} onSort={onSort} align="end" />
        <SortHeader label="ยอดขายรวม (ชิ้น)" column="sales" sort={sort} onSort={onSort} align="end" />
        <SortHeader label="รายได้รวม (บาท)" column="revenue" sort={sort} onSort={onSort} align="end" hint="เรียงตามรายได้รวมของคลิปในรอบล่าสุด" />
        <SortHeader label="ความยาวคลิปเฉลี่ย" column="seconds" sort={sort} onSort={onSort} align="end" hint="เรียงตามความยาวคลิปเฉลี่ย (ไม่ใช่เวลาที่คนดู)" />
        <SortHeader label="วิเคราะห์แล้ว" column="coverage" sort={sort} onSort={onSort} hint="เรียงตามสัดส่วนคลิปที่วิเคราะห์แล้ว" />
        <th scope="col">จุดเด่นแบรนด์</th>
        <th scope="col"><span className="sr-only">รายละเอียด</span></th>
      </tr></thead>
      <tbody ref={body}>
        {loading && <SkeletonRows rows={6} columns={COLUMNS} />}
        {rows.map((brand, index) => {
          const expanded = open === brand.brand_id;
          const detailId = `brand-detail-${brand.brand_id}`;
          const coverage = percent(brand.analyzed_count, brand.clip_count);
          const featured = featuredRank(brand.brand_name) >= 0;
          const toggle = () => setOpen(expanded ? null : brand.brand_id);
          const trial = brand.analysis;
          const profile = brand.profile;
          return <Fragment key={brand.brand_id}>
            <tr className="lux-row" data-open={expanded} data-flip={`row-${brand.brand_id}`} style={{ '--i': index } as CSSProperties}
              onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) toggle(); }}>
              <td className="lux-rank">{String(index + 1).padStart(2, '0')}</td>
              <th scope="row" className="lux-brand">
                <span className="lux-brand__name">{brand.brand_name}</span>
                {featured && mixed && <span className="lux-tag lux-tag--gold" title="แบรนด์หลักที่ทีมติดตาม">หลัก</span>}
                <span className="lux-brand__meta">{brand.run_date ? `รอบ ${formatDate(brand.run_date)}` : 'ยังไม่มีรอบที่เสร็จ'}</span>
                {!quietStatuses.includes(rowStatus(brand)) && <StatusPill status={rowStatus(brand)} />}
              </th>
              <td className="lux-metric" data-align="end" data-label="วิวเฉลี่ย/คลิป">
                <strong title={brand.average_views?.toLocaleString('th-TH')}>{shortNumber(brand.average_views)}{brand.average_views != null && <span className="lux-unit"> วิว</span>}</strong>
                {brand.brand_id === leaderViews && <span className="lux-crown">สูงสุด</span>}
                <DataBar share={barShare(brand.average_views, maxViews)} />
                <small>จาก {brand.views_count}/{brand.clip_count} คลิป</small>
              </td>
              <td className="lux-metric" data-align="end" data-label="ยอดขายรวม">
                <strong title={brand.sales_total?.toLocaleString('th-TH')}>{shortNumber(brand.sales_total)}{brand.sales_total != null && <span className="lux-unit"> ชิ้น</span>}</strong>
                {brand.brand_id === leaderSales && <span className="lux-crown">สูงสุด</span>}
                <DataBar share={barShare(brand.sales_total, maxSales)} />
                <small>{conversion(brand) ?? `จาก ${brand.sales_count}/${brand.clip_count} คลิป`}</small>
              </td>
              <td className="lux-metric" data-align="end" data-label="รายได้รวม">
                <strong title={brand.revenue_total?.toLocaleString('th-TH')}>{brand.revenue_total != null && '฿'}{shortNumber(brand.revenue_total ?? null)}</strong>
                <DataBar share={barShare(brand.revenue_total ?? null, maxRevenue)} />
                <small>จาก {brand.revenue_count ?? 0}/{brand.clip_count} คลิป</small>
              </td>
              <td className="lux-metric" data-align="end" data-label="ความยาวคลิปเฉลี่ย">
                <strong className="lux-length">{brand.average_seconds ? durationText(brand.average_seconds) : '—'}</strong>
                <small>{durationRange(brand.shortest_seconds, brand.longest_seconds)}</small>
                <small>จาก {brand.seconds_count ?? 0}/{brand.clip_count} คลิป</small>
              </td>
              <td className="lux-cover" data-label="วิเคราะห์แล้ว">
                <strong data-partial={coverage < 100}>{brand.analyzed_count}/{brand.clip_count} คลิป</strong>
                {coverage < 100 && <small>วิเคราะห์แล้ว {coverage}%</small>}
              </td>
              <td className="lux-text" data-label="จุดเด่นแบรนด์">
                {profile?.character ? <><p className="lux-clamp">{phrases(profile.character)}</p>
                    <small className="lux-muted" data-confidence={profile.confidence}>ข้อมูลออนไลน์ · {confidenceLabels[profile.confidence]}</small></>
                  : trial ? <><ul className="lux-selling">{trial.selling.map((line) => <li key={line} title={line}>{line}</li>)}</ul>
                    <small className="lux-muted">จากคลิป · ข้อมูลทดลอง</small></>
                  : brand.highlight ? <><p className="lux-clamp">{brand.highlight}</p><small className="lux-muted">จากคลิปตัวอย่าง</small></>
                  : <span className="lux-muted">{brand.message || 'ยังไม่มีสรุปที่แสดง'}</span>}
              </td>
              <td className="lux-toggle-cell">
                <button type="button" className="lux-toggle" aria-expanded={expanded} aria-controls={detailId}
                  aria-label={`${expanded ? 'ซ่อน' : 'ดู'}รายละเอียด ${brand.brand_name}`} onClick={toggle}>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </td>
            </tr>
            <DetailRow id={detailId} open={expanded} colSpan={COLUMNS} flipKey={`detail-${brand.brand_id}`}>
              <div className="lux-detail-grid">
                {profile && <section className="lux-profile">
                  <h3><Globe size={15} aria-hidden="true" /> จุดเด่นแบรนด์จากข้อมูลออนไลน์</h3>
                  <span className="lux-tag" data-confidence={profile.confidence}>{confidenceLabels[profile.confidence]} · ค้นเมื่อ {new Date(profile.checked).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  {profile.character && <p><strong>{profile.character}</strong></p>}
                  {profile.strengths.length > 0 && <ul className="lux-points">{profile.strengths.map((point) => <li key={point}>{point}</li>)}</ul>}
                  {profile.why && <p>{profile.why}</p>}
                  {profile.caveat && <p className="lux-muted">⚠ {profile.caveat}</p>}
                  {profile.sources.length > 0 && <p className="lux-sources">ที่มา: {profile.sources.map(([title, url]) =>
                    <a key={url} href={url} target="_blank" rel="noreferrer">{title}</a>)}</p>}
                </section>}
                {brand.products && brand.products.length > 0 && <section className="lux-products">
                  <h3><Package size={15} aria-hidden="true" /> สินค้าที่ขายในคลิป</h3>
                  <ProductList products={brand.products} />
                  <small className="lux-muted">กดที่สินค้าเพื่อดูรายละเอียด · ยอดทุกช่องทาง 30 วัน</small>
                </section>}
                <section>
                  <h3><Sparkles size={15} aria-hidden="true" /> จุดเด่นจากคลิป</h3>
                  {trial ? <>
                    <span className="lux-tag">ทดลอง · รวม {trial.total} คลิป รอบ {trial.runDate}</span>
                    <p>{trial.headline}</p>
                    {([['เปิดคลิปด้วย', trial.hooks], ['รูปแบบคลิป', trial.formats]] as const).map(([label, counts]) => counts &&
                      <div key={label} className="lux-counts"><span>{label}</span>
                        {counts.map(([name, count]) => <span key={name} className="lux-chip">{name} <strong>{count}/{trial.total}</strong></span>)}
                      </div>)}
                    <details className="lux-why"><summary>ดูรายละเอียด</summary>
                      <ul className="lux-points">{trial.points.map((point) => <li key={point.text}>
                        {point.text} <strong>{point.count}/{trial.total} คลิป</strong></li>)}</ul>
                    </details>
                  </> : <>
                    <span className="lux-tag">{homeInsightSource(brand.highlight, brand.source_label)}</span>
                    <p>{brand.highlight || 'ยังไม่มีสรุปจุดเด่นของแบรนด์นี้'}</p>
                  </>}
                  {brand.message && <p className="lux-muted">{brand.message}</p>}
                  {brand.status === 'needs_analysis' && <Link className="lux-link" to="/runs">เก็บวิดีโอและวิเคราะห์คลิป →</Link>}
                </section>
                <section>
                  <h3><Lightbulb size={15} aria-hidden="true" /> ไอเดียน่าลอง</h3>
                  {trial ? <dl className="lux-try">
                    <dt>เปิดคลิป</dt><dd>{trial.tryNext.open}</dd>
                    <dt>กลางคลิป</dt><dd>{trial.tryNext.show}</dd>
                    <dt>ปิดการขาย</dt><dd>{trial.tryNext.close}</dd>
                  </dl> : brand.idea ? <blockquote className="lux-quote">{brand.idea}</blockquote>
                    : <p className="lux-muted">ยังไม่มีไอเดียจากรายงานของแบรนด์นี้</p>}
                </section>
                <section>
                  <h3><PlayCircle size={15} aria-hidden="true" /> คลิปของแบรนด์</h3>
                  {brand.all_clips?.length ? <ol className="lux-clip-list">{brand.all_clips.map((clip) => <li key={clip.id}>
                    <Link to={`/clips/${clip.id}?report=run:${brand.run_id}`}>{clip.title || 'คลิปไม่มีชื่อ'}</Link>
                  </li>)}</ol> : <p className="lux-muted">ยังไม่มีคลิป · วิเคราะห์แล้ว {brand.analyzed_count}/{brand.clip_count} คลิป</p>}
                  {brand.source_url && <Link className="lux-link" to={brand.source_url}>ดูรายงานต้นทาง →</Link>}
                  {brand.run_id && <div><button type="button" className="lux-line-open" onClick={() => onLine(brand.brand_id)}>
                    <Send size={14} aria-hidden="true" /> ส่งการ์ดแบรนด์นี้ทาง LINE</button></div>}
                </section>
              </div>
            </DetailRow>
          </Fragment>;
        })}
      </tbody>
    </table>
  </div></>;
}

/** Items sold per 1,000 views, only when every clip has both numbers so the ratio is not skewed. */
function conversion(brand: HomeBrand): string | null {
  const { average_views: views, sales_total: sales, views_count, sales_count, clip_count } = brand;
  if (!views || sales == null || !clip_count || views_count !== clip_count || sales_count !== clip_count) return null;
  return `ขาย ${(sales * 1000 / (views * views_count)).toLocaleString('th-TH', { maximumFractionDigits: 1 })} ชิ้น / 1,000 วิว`;
}
