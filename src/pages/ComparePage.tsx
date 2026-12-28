import { Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';
import { Notice } from '../components/RetroNotice';
import type { BrandProduct, HomeBrand } from '../features/home/BrandTable';
import type { HomeTheme } from '../features/home/ThemeSection';
import { durationRange, durationText, price } from '../lib/clipMetrics';
import { Meter } from '../features/home/HomeParts';
import { barShare, bestSeller, compareVerdict, itemsPerThousandViews, shortNumber, unevenData } from '../features/home/homeTable';
import { brandModels, towerModel } from '../features/sugar/brandModels';
import { useStage } from '../features/sugar/useStage';
import { byFeatured, featuredRank } from '../lib/featuredBrands';
import { errorMessage, formatDate, formatDays } from '../lib/presentation';
import { readCache, writeCache } from '../lib/tabCache';
import '../styles/sight-data.css';
import '../styles/sugar.css';
import '../styles/sv-compare.css';

type Overview = { brands: HomeBrand[] };
type Themes = { themes: HomeTheme[] };

const MAX = 3;
const confidence = { high: 'แหล่งข้อมูลตรงกัน', medium: 'ข้อมูลบางส่วนไม่ตรงกัน', low: 'ยังยืนยันไม่ได้' };

type Metric = { label: string; total?: boolean; count?: (brand: HomeBrand) => number; value: (brand: HomeBrand) => number | null; show: (value: number) => string; neutral?: boolean; note?: (brand: HomeBrand) => string };
const metrics: Metric[] = [
  { label: 'วิวเฉลี่ยต่อคลิป', value: (b) => b.average_views, count: (b) => b.views_count, show: (v) => `${shortNumber(v)} วิว` },
  { label: 'ชิ้นที่ขายได้', total: true, value: (b) => b.sales_total, count: (b) => b.sales_count, show: (v) => `${Math.round(v).toLocaleString('th-TH')} ชิ้น` },
  { label: 'รายได้', total: true, value: (b) => b.revenue_total ?? null, count: (b) => b.revenue_count ?? 0, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ชิ้นที่ขายได้ต่อ 1,000 วิว', value: itemsPerThousandViews, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น` },
  { label: 'ความยาวคลิปเฉลี่ย', value: (b) => b.average_seconds ?? null, count: (b) => b.seconds_count ?? 0, show: durationText, neutral: true, note: (b) => durationRange(b.shortest_seconds, b.longest_seconds) },
];

const productMetrics: { label: string; value: (product: BrandProduct) => number | null; show: (value: number) => string; neutral?: boolean }[] = [
  { label: 'รายได้สินค้าหลัก', value: (p) => p.revenue, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ขายได้', value: (p) => p.units_sold, show: (v) => `${shortNumber(v)} ชิ้น` },
  { label: 'รายได้จากวิดีโอ', value: (p) => p.video_share, show: (v) => `${v}%`, neutral: true },
  { label: 'คอนเวอร์ชันของครีเอเตอร์', value: (p) => p.creator_conversion, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%` },
];
const top = (brand: HomeBrand) => brand.products?.[0];
/** The days the figures cover and when they were collected. */
const collected = (brand: HomeBrand) => brand.run_date
  ? `${brand.date_range ? `ยอดช่วง ${formatDays(...brand.date_range)} ` : ''}เก็บเมื่อ ${formatDate(brand.run_date)}` : '';

/** The chosen brands side by side in 3D; drag to turn them. */
function Duel({ brands, all }: { brands: HomeBrand[]; all: HomeBrand[] }) {
  const ids = brands.map((brand) => towerModel(brand.brand_name, all.indexOf(brand)));
  const { host, state } = useStage('viewer', () => ({ ids }), ids.join());
  if (state === 'failed') return null;
  return <div className="sv-duel" role="img" aria-label={`โมเดล 3D ของ ${brands.map((brand) => brand.brand_name).join(' กับ ')}`}>
    <div ref={host} className="sugar-stage" />
    {brands.some((brand) => !brandModels(brand.brand_name).length) && <p>ชิ้นที่มีแต่ชื่อแบรนด์เป็นหุ่นจำลอง ไม่ใช่สินค้าจริง</p>}
  </div>;
}

export function ComparePage() {
  const [overview, setOverview] = useState<Overview | undefined>(() => readCache<Overview>('brands'));
  const [themes, setThemes] = useState<HomeTheme[]>();
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => {
      setOverview(result); setError('');
      writeCache('brands', result);
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);

  const brands = useMemo(() => [...(overview?.brands ?? [])].sort(byFeatured), [overview]);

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

  const columns = { '--n': chosen.length } as CSSProperties;
  const empty = <span className="sv-compare__none">ยังไม่มีข้อมูล</span>;
  const missing: string[] = [];
  /** `text` rows read as sentences: with three brands on a phone they go one brand after another. */
  const row = (label: string, cell: (brand: HomeBrand, index: number) => ReactNode, { best, text }: { best?: (index: number) => boolean; text?: boolean } = {}) => {
    const cells = chosen.map(cell);
    // A row nobody has anything for is named once at the end instead.
    if (cells.every((content) => content === empty)) { missing.push(label); return null; }
    return <div key={label} className="sv-cmp">
      <h3>{label}</h3>
      <div className="sv-cols" data-text={text || undefined} style={columns}>{chosen.map((brand, index) => <div key={brand.brand_id} data-best={best?.(index) || undefined}>
        {text && <b className="sv-cmp__who">{brand.brand_name}</b>}{cells[index]}</div>)}</div>
    </div>;
  };
  const part = (title: string, source: string, rows: ReactNode[]) => rows.some(Boolean) && <><h2 className="sv-compare__part">{title} <small>{source}</small></h2>{rows}</>;
  const list = (items: ReactNode[] | undefined) => items && items.length ? <ul>{items.slice(0, 3).map((item, index) => <li key={index}>{item}</li>)}</ul> : empty;
  /** One figure per brand; the highest is red unless the figure is not a contest or two brands share it. */
  const figures = (label: string, values: (number | null)[], show: (value: number, brand: HomeBrand) => string, neutral?: boolean, note?: (brand: HomeBrand) => ReactNode) => {
    const most = Math.max(0, ...values.map((value) => value ?? 0));
    const alone = values.filter((value) => value === most).length === 1 && values.filter((value) => value != null).length > 1;
    const leads = (index: number) => !neutral && alone && most > 0 && values[index] === most;
    return row(label, (brand, index) => {
      const value = values[index];
      return value == null ? empty : <><strong>{show(value, brand)}</strong>{leads(index) && <span className="sr-only">สูงสุด</span>}
        {!neutral && <Meter share={barShare(value, most)} />}{note?.(brand)}</>;
    }, { best: leads });
  };
  const verdict = compareVerdict(chosen);
  const rate = (brand: HomeBrand) => `${itemsPerThousandViews(brand)!.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น`;
  const lookFirst = verdict && bestSeller(verdict.seller.all_clips);
  const uneven = unevenData(chosen);
  // Said once in the heading when every brand shares it, under each brand when they do not.
  const shared = chosen.every((brand) => collected(brand) === collected(chosen[0])) && chosen[0] ? collected(chosen[0]) : '';
  const sameCount = chosen.every((brand) => brand.clip_count === chosen[0].clip_count);
  const totalOf = sameCount ? `รวม ${chosen[0]?.clip_count} คลิป` : 'รวมทุกคลิปที่เก็บ';

  return <section className="sv-compare" aria-labelledby="compare-title">
    <header className="home-wrap sv-compare__intro">
      <div><h1 id="compare-title">เปรียบเทียบแบรนด์</h1><p>เลือกได้ 2 ถึง {MAX} แบรนด์ ตัวเลขมาจากคลิปอันดับต้นใน Kalodata ไม่เกิน 5 คลิปต่อแบรนด์ ไม่ใช่ยอดทั้งแบรนด์</p>
        {shared && <p>{shared}</p>}</div>
      {chosen.length < MAX && brands.length > chosen.length && <button type="button" className="btn"
        onClick={() => setChosen([...chosenIds, brands.find((brand) => !chosenIds.includes(brand.brand_id))!.brand_id])}>
        <Plus size={18} aria-hidden="true" /> เพิ่มแบรนด์</button>}
    </header>
    <Duel brands={chosen} all={brands} />
    {error && <p className="home-wrap sv-compare__error" role="alert">อัปเดตข้อมูลไม่สำเร็จ: {error} กำลังแสดงข้อมูลเดิม</p>}

    <div className="sv-vs"><div className="home-wrap sv-cols" style={columns}>
      {chosen.map((brand, index) => <div key={brand.brand_id}>
        <div className="sv-vs__pick">
          <Select aria-label={`แบรนด์ที่ ${index + 1}`} value={String(brand.brand_id)}
            onChange={(event) => setChosen(chosenIds.map((id, at) => at === index ? Number(event.target.value) : id))}>
            {(['แบรนด์หลัก', 'แบรนด์อื่น'] as const).map((group) => <optgroup key={group} label={group}>
              {brands.filter((option) => (featuredRank(option.brand_name) >= 0) === (group === 'แบรนด์หลัก'))
                .map((option) => <option key={option.brand_id} value={String(option.brand_id)}
                  disabled={option.brand_id !== brand.brand_id && chosenIds.includes(option.brand_id)}>{option.brand_name}</option>)}
            </optgroup>)}
          </Select>
          {chosen.length > 2 && <button type="button" aria-label={`เอา ${brand.brand_name} ออก`}
            onClick={() => setChosen(chosenIds.filter((id) => id !== brand.brand_id))}><X size={18} aria-hidden="true" /></button>}
        </div>
      </div>)}
    </div></div>

    <div className="home-wrap">
      <div className="sv-cols sv-basis" style={columns}>{chosen.map((brand) => <p key={brand.brand_id}>
        {brand.run_date ? <><span>{brand.clip_count} คลิป{!!brand.ad_count && ` (โฆษณา ${brand.ad_count})`}</span> <span>วิเคราะห์แล้ว {brand.analyzed_count}/{brand.clip_count}</span>{' '}
          {!shared && <><span>{collected(brand)}</span>{' '}</>}
          <Link className="sv-compare__link" to={'/clips?' + new URLSearchParams({ brand: brand.brand_name, ...(brand.run_id && { run: brand.run_id }) })}>ดูคลิป</Link></> : 'ยังไม่มีรอบข้อมูล'}
      </p>)}</div>
      {!!uneven.length && <Notice tone="warn">{uneven.join(' และ')} ยอดรวมจึงเทียบกันตรง ๆ ไม่ได้ ให้ดูค่าเฉลี่ยและชิ้นที่ขายได้ต่อ 1,000 วิวแทน</Notice>}

      {verdict && <section className="sv-verdict">
        <h2>{verdict.seller === verdict.watched ? `${verdict.seller.brand_name} นำทั้งวิวและการขายต่อวิว`
          : `${verdict.watched.brand_name} คนดูเยอะกว่า แต่ ${verdict.seller.brand_name} ขายต่อวิวได้มากกว่า`}</h2>
        <p>{verdict.seller.brand_name} ขายได้ {rate(verdict.seller)} ต่อ 1,000 วิว เทียบกับ {verdict.last.brand_name} ที่ {rate(verdict.last)}
          {lookFirst && <> คลิปที่ควรดูก่อนคือ <Link className="sv-compare__link" to={`/clips/${lookFirst.id}?report=run:${verdict.seller.run_id}`}>{lookFirst.title || 'คลิปไม่มีชื่อ'}</Link></>}</p>
      </section>}

      {metrics.map((metric) => figures(metric.total ? `${metric.label}${totalOf}` : metric.label, chosen.map(metric.value), metric.show, metric.neutral || (metric.total && !!uneven.length), (brand) => {
        const count = metric.count?.(brand);
        return <>{metric.note?.(brand) && <small>{metric.note(brand)}</small>}
          {count != null && count < brand.clip_count && <small>จาก {count} ใน {brand.clip_count} คลิป</small>}</>;
      }))}
      {row('คลิปที่ขายเก่งที่สุดเทียบกับจำนวนคนดู', (brand) => {
        const clip = bestSeller(brand.all_clips);
        return clip ? <><Link className="sv-compare__link" to={`/clips/${clip.id}?report=run:${brand.run_id}`}>{clip.title || 'คลิปไม่มีชื่อ'}</Link>
          <small>{clip.sales!.toLocaleString('th-TH')} ชิ้น จาก {shortNumber(clip.views)} วิว</small></> : empty;
      }, { text: true })}

      {part('สินค้าที่ขายในคลิป', 'ยอดของสินค้าทุกช่องทาง 30 วันล่าสุด จาก Kalodata', [
        row('สินค้าเด่น', (brand) => top(brand) ? <a className="sv-compare__product" href={top(brand)!.url} target="_blank" rel="noreferrer" title={top(brand)!.name}>
          {top(brand)!.image_url && <img src={top(brand)!.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <span><b>{top(brand)!.name}</b><small>{[price(top(brand)!.price), `ใช้ใน ${top(brand)!.clip_count} คลิป`].join(' · ')}</small></span>
        </a> : empty, { text: true }),
        ...productMetrics.map((metric) => figures(metric.label, chosen.map((brand) => top(brand) ? metric.value(top(brand)!) : null), metric.show, metric.neutral)),
        row('จุดขายของสินค้า', (brand) => list(top(brand)?.selling_points), { text: true }),
        row('สินค้าอื่นในคลิป', (brand) => brand.products?.length === 1 && top(brand)!.clip_count === brand.clip_count
          ? <span className="sv-compare__none">{brand.clip_count > 1 ? `ทั้ง ${brand.clip_count} คลิปขายสินค้าเดียวกัน` : 'มีคลิปเดียว'}</span>
          : list((brand.products ?? []).slice(1, 4).map((product) =>
            <><span className="sv-compare__clamp1">{product.name}</span> <small>{product.clip_count} คลิป</small></>)), { text: true }),
      ])}

      {part('ตัวตนแบรนด์', 'จากข้อมูลออนไลน์', [
        row('แบรนด์นี้คือ', (brand) => brand.profile?.character ? <p>{brand.profile.character}</p> : empty, { text: true }),
        row('จุดแข็ง', (brand) => list(brand.profile?.strengths), { text: true }),
        row('ทำไมคนเลือก', (brand) => brand.profile?.why ? <p>{brand.profile.why}</p> : empty, { text: true }),
        row('ความน่าเชื่อถือของข้อมูล', (brand) => brand.profile
          ? <span className="sv-compare__trust" data-confidence={brand.profile.confidence}>{confidence[brand.profile.confidence]}</span> : empty, { text: true }),
        row('วิธีเปิดคลิปที่ใช้บ่อย', (brand) => themes === undefined ? <span className="sv-compare__none">กำลังโหลด…</span>
          : list(themesFor(brand).map((theme) => <>{theme.name} <small>{theme.count} คลิป</small></>)), { text: true }),
      ])}
      {!!missing.length && <p className="sv-compare__missing">แบรนด์ที่เลือกยังไม่มีข้อมูล: {missing.join(', ')}</p>}
    </div>
  </section>;
}
