import { ArrowRight, ChevronDown, Lightbulb, Send, Sparkles } from 'lucide-react';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { homeInsightSource } from '../brand-summary/homeInsightStatus';
import { formatDate } from '../../lib/presentation';
import { brandModels } from '../sugar/brandModels';
import { useShots } from '../sugar/ProductViewer';
import { DetailRow, Meter, SkeletonRows, SortHeader, SortSelect, useFlipRows, StatusPill } from './HomeParts';
import { durationRange, durationText } from '../../lib/clipMetrics';
import '../../styles/clip-info.css';
import '../../styles/sight-data.css';
import { barShare, itemsPerThousandViews, nextSort, shortNumber, rowStatus, sortRows, type SortState } from './homeTable';

export type HomeBrand = {
  brand_id: number; brand_name: string; run_id: string | null; run_date: string | null;
  status: string; message: string; fingerprint: string | null; job_id: string | null;
  source_label: string; source_url: string;
  highlight: string; idea: string; clips: { id: number; title: string }[];
  average_views: number | null; views_count: number; sales_total: number | null; sales_count: number;
  revenue_total?: number | null; revenue_count?: number;
  average_seconds?: number | null; shortest_seconds?: number | null; longest_seconds?: number | null; seconds_count?: number;
  clip_count: number; analyzed_count: number;
  /** How many of the clips are boosted, and the days the figures cover. */
  ad_count?: number; date_range?: [string, string] | null;
  analysis?: BrandAnalysis | null; job_created_at?: string | null; profile?: BrandProfile | null;
  products?: BrandProduct[];
  all_clips?: { id: number; title: string; views?: number | null; sales?: number | null; cover?: string }[];
  /** Our own page for this brand, when it is one of ours. */
  own_profile_id?: number | null;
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

export type BrandAnalysis = {
  runDate: string; total: number; selling: string[]; headline: string;
  hooks?: [string, number][]; formats?: [string, number][];
  points: { text: string; count: number }[]; tryNext: { open: string; show: string; close: string };
};

type SortKey = 'name' | 'views' | 'sales' | 'revenue' | 'rate' | 'seconds' | 'coverage';
const COLUMNS = 8;
/** Nothing is wrong or in progress, so the row needs no status label. */
const quietStatuses = ['ready', 'complete', 'analyzed', 'cancelled'];

/** The picture of what a brand sells, else our 3D model of it, or its initial on a tint when no round has read one. */
export function BrandPicture({ brand, shot }: { brand: HomeBrand; shot?: string }) {
  const url = brand.products?.find((product) => product.image_url)?.image_url ?? shot;
  const [broken, setBroken] = useState<string>();
  return <span className="sv-pack" data-tint={brand.brand_id % 5} aria-hidden="true">{url && broken !== url
    ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(url)} /> : brand.brand_name.trim().charAt(0).toUpperCase()}</span>;
}

/** Shown under a figure only when some clips lack that number. */
const partOf = (count: number | undefined, brand: HomeBrand) => (count ?? 0) > 0 && count! < brand.clip_count
  ? <small>จาก {count} ใน {brand.clip_count} คลิป</small> : null;

export function BrandTable({ brands, loading, team, featuredRank, onLine }: {
  brands: HomeBrand[]; loading: boolean; team: boolean; featuredRank: (name: string) => number; onLine: (brandId: number) => void;
}) {
  const [sort, setSort] = useState<SortState<SortKey>>({ key: 'views', direction: 'desc' });
  const [open, setOpen] = useState<number | null>(null);

  const rows = useMemo(() => {
    if (!sort) return brands;
    const value = {
      name: (brand: HomeBrand) => brand.brand_name,
      views: (brand: HomeBrand) => brand.average_views,
      sales: (brand: HomeBrand) => brand.sales_total,
      revenue: (brand: HomeBrand) => brand.revenue_total ?? null,
      rate: itemsPerThousandViews,
      seconds: (brand: HomeBrand) => brand.average_seconds ?? null,
      coverage: (brand: HomeBrand) => brand.clip_count ? brand.analyzed_count / brand.clip_count : null,
    }[sort.key];
    return sortRows(brands, value, sort.direction);
  }, [brands, sort]);
  const most = (value: (brand: HomeBrand) => number | null | undefined) => Math.max(0, ...brands.map((brand) => value(brand) ?? 0));
  const max = { views: most((brand) => brand.average_views), sales: most((brand) => brand.sales_total), revenue: most((brand) => brand.revenue_total), rate: most(itemsPerThousandViews) };
  const shots = useShots(brands.flatMap((brand) => brandModels(brand.brand_name)[0]?.id ?? []));
  const body = useFlipRows([...rows.map((brand) => brand.brand_id), open].join('|'));
  const onSort = (key: SortKey) => setSort((current) => nextSort(current, key, key === 'name' ? 'asc' : 'desc'));
  const figure = (label: string, text: string, value: number | null | undefined, highest: number, note?: ReactNode) => <td data-align="end" data-label={label}>
    <strong title={value?.toLocaleString('th-TH')}>{value == null ? '—' : text}</strong><Meter share={barShare(value, highest)} />{note}</td>;

  // The "main brand" tag only says something when other brands are on screen with them.
  const mixed = brands.some((brand) => featuredRank(brand.brand_name) < 0 && !brand.own_profile_id);

  return <><SortSelect sort={sort} onChange={setSort} columns={[
    { key: 'name', label: 'ชื่อแบรนด์', first: 'asc' }, { key: 'views', label: 'วิวเฉลี่ย' }, { key: 'sales', label: 'ยอดขาย' },
    { key: 'revenue', label: 'รายได้' }, { key: 'rate', label: 'ขายต่อพันวิว' }, { key: 'seconds', label: 'ความยาวเฉลี่ย' }, { key: 'coverage', label: 'วิเคราะห์แล้ว' },
  ]} />
    <table className="sv-brands">
      <caption className="sr-only">สรุปแบรนด์: วิวเฉลี่ย ยอดขาย รายได้ ชิ้นที่ขายได้ต่อ 1,000 วิว ความยาวคลิปเฉลี่ย และจำนวนคลิปที่วิเคราะห์แล้ว กดแถวเพื่อดูจุดเด่นจากคลิปและไอเดียน่าลอง</caption>
      <thead><tr>
        <SortHeader label="แบรนด์" column="name" sort={sort} onSort={onSort} hint="เรียงตามชื่อแบรนด์" />
        <SortHeader label="วิวเฉลี่ย" column="views" sort={sort} onSort={onSort} align="end" hint="วิวเฉลี่ยต่อคลิป" />
        <SortHeader label="ยอดขาย" column="sales" sort={sort} onSort={onSort} align="end" hint="ชิ้นที่ขายได้รวมทุกคลิปในรอบล่าสุด" />
        <SortHeader label="รายได้" column="revenue" sort={sort} onSort={onSort} align="end" hint="รายได้รวมของคลิปในรอบล่าสุด (บาท)" />
        <SortHeader label="ขายต่อพันวิว" column="rate" sort={sort} onSort={onSort} align="end" hint="ชิ้นที่ขายได้ต่อ 1,000 วิว คิดเฉพาะแบรนด์ที่ทุกคลิปมีครบทั้งวิวและยอดขาย" />
        <SortHeader label="ความยาวเฉลี่ย" column="seconds" sort={sort} onSort={onSort} align="end" hint="ความยาวคลิปเฉลี่ย ไม่ใช่เวลาที่คนดู" />
        <SortHeader label="วิเคราะห์แล้ว" column="coverage" sort={sort} onSort={onSort} align="end" hint="จำนวนคลิปที่ AI วิเคราะห์แล้ว" />
        <th scope="col"><span className="sr-only">รายละเอียด</span></th>
      </tr></thead>
      <tbody ref={body}>
        {loading && <SkeletonRows rows={6} columns={COLUMNS} />}
        {rows.map((brand) => {
          const expanded = open === brand.brand_id;
          const detailId = `brand-detail-${brand.brand_id}`;
          const featured = featuredRank(brand.brand_name) >= 0;
          const toggle = () => setOpen(expanded ? null : brand.brand_id);
          const trial = brand.analysis;
          const rate = itemsPerThousandViews(brand);
          return <Fragment key={brand.brand_id}>
            <tr className="sv-brands__row" data-open={expanded} data-flip={`row-${brand.brand_id}`}
              onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) toggle(); }}>
              <th scope="row"><div className="sv-who"><BrandPicture brand={brand} shot={shots[brandModels(brand.brand_name)[0]?.id]} />
                <span><b>{brand.brand_name}</b>{brand.own_profile_id ? <span className="lux-tag">ของเรา</span> : featured && mixed && <span className="lux-tag lux-tag--gold" title="แบรนด์หลักที่ทีมติดตาม">หลัก</span>}
                  <small title={brand.products?.[0]?.name}>{brand.products?.[0]?.name ?? (brand.run_date ? `รอบ ${formatDate(brand.run_date)}` : 'ยังไม่มีรอบที่เสร็จ')}</small>
                  {!quietStatuses.includes(rowStatus(brand)) && <StatusPill status={rowStatus(brand)} />}</span></div></th>
              {figure('วิวเฉลี่ย', shortNumber(brand.average_views), brand.average_views, max.views, partOf(brand.views_count, brand))}
              {figure('ยอดขาย', `${shortNumber(brand.sales_total)} ชิ้น`, brand.sales_total, max.sales, partOf(brand.sales_count, brand))}
              {figure('รายได้', `฿${shortNumber(brand.revenue_total)}`, brand.revenue_total, max.revenue, partOf(brand.revenue_count, brand))}
              {figure('ขายต่อพันวิว', `${rate?.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น`, rate, max.rate)}
              <td data-align="end" data-label="ความยาวเฉลี่ย">{brand.average_seconds ? durationText(brand.average_seconds) : '—'}
                {!!brand.average_seconds && <small>{durationRange(brand.shortest_seconds, brand.longest_seconds)}</small>}</td>
              <td data-align="end" data-label="วิเคราะห์แล้ว">{brand.clip_count ? `${brand.analyzed_count} จาก ${brand.clip_count}` : '—'}</td>
              <td className="sv-brands__toggle">
                <button type="button" aria-expanded={expanded} aria-controls={detailId}
                  aria-label={`${expanded ? 'ซ่อน' : 'ดู'}รายละเอียด ${brand.brand_name}`} onClick={toggle}>
                  <ChevronDown size={20} aria-hidden="true" />
                </button>
              </td>
            </tr>
            <DetailRow id={detailId} open={expanded} colSpan={COLUMNS} flipKey={`detail-${brand.brand_id}`}>
              <div className="lux-detail-grid">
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
              </div>
              <div className="sv-brands__more">
                <Link className="btn btn--primary" to={team && brand.own_profile_id ? `/brands?id=${brand.own_profile_id}` : `/brand/${brand.brand_id}`}>รายละเอียดเพิ่มเติม<ArrowRight size={16} aria-hidden="true" /></Link>
                {brand.run_id && <button type="button" className="btn" onClick={() => onLine(brand.brand_id)}><Send size={16} aria-hidden="true" />ส่งการ์ดทาง LINE</button>}
              </div>
            </DetailRow>
          </Fragment>;
        })}
      </tbody>
    </table></>;
}
