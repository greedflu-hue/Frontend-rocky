import { Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';
import { Notice } from '../components/RetroNotice';
import type { BrandProduct, HomeBrand } from '../features/home/BrandTable';
import { Shot } from '../features/brands/BrandHero';
import { lines, type BrandProfile } from '../features/brands/brands';
import { baht, duelBrands, duelItems, pickBrands, type DuelBrand, type DuelItem } from '../features/brands/duel';
import type { HomeTheme } from '../features/home/ThemeSection';
import { durationRange, durationText } from '../lib/clipMetrics';
import { Meter } from '../features/home/HomeParts';
import { barShare, bestSeller, compareVerdict, itemsPerThousandViews, shortNumber, unevenData } from '../features/home/homeTable';
import { plainModel, towerModel } from '../features/sugar/brandModels';
import { useShots } from '../features/sugar/ProductViewer';
import { useStage } from '../features/sugar/useStage';
import { featuredRank } from '../lib/featuredBrands';
import { errorMessage, formatDay, formatDays } from '../lib/presentation';
import { readCache, writeCache } from '../lib/tabCache';
import '../styles/briefs.css';
import '../styles/sight-data.css';
import '../styles/sugar.css';
import '../styles/sv-compare.css';

type Overview = { brands: HomeBrand[] };
type Themes = { themes: HomeTheme[] };

const MAX = 3;
const confidence = { high: 'แหล่งข้อมูลตรงกัน', medium: 'ข้อมูลบางส่วนไม่ตรงกัน', low: 'ยังยืนยันไม่ได้' };

type Metric = { label: string; total?: boolean; sold?: boolean; count?: (brand: HomeBrand) => number; value: (brand: HomeBrand) => number | null; show: (value: number) => string; neutral?: boolean; note?: (brand: HomeBrand) => string; none?: string };
const metrics: Metric[] = [
  { label: 'วิวเฉลี่ยต่อคลิป', value: (b) => b.average_views, count: (b) => b.views_count, show: (v) => `${shortNumber(v)} วิว` },
  { label: 'ชิ้นที่ขายได้', total: true, sold: true, value: (b) => b.sales_total, count: (b) => b.sales_count, show: (v) => `${Math.round(v).toLocaleString('th-TH')} ชิ้น` },
  { label: 'รายได้', total: true, sold: true, value: (b) => b.revenue_total ?? null, count: (b) => b.revenue_count ?? 0, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ชิ้นที่ขายได้ต่อ 1,000 วิว', sold: true, value: itemsPerThousandViews, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น` },
  { label: 'ความยาวคลิปเฉลี่ย', value: (b) => b.average_seconds ?? null, count: (b) => b.seconds_count ?? 0, show: durationText, neutral: true, note: (b) => durationRange(b.shortest_seconds, b.longest_seconds), none: 'ยังไม่ได้เก็บความยาวคลิป' },
];

const productMetrics: { label: string; value: (product: BrandProduct) => number | null; show: (value: number) => string; neutral?: boolean }[] = [
  { label: 'รายได้สินค้าหลัก', value: (p) => p.revenue, show: (v) => `฿${shortNumber(v)}` },
  { label: 'ขายได้', value: (p) => p.units_sold, show: (v) => `${shortNumber(v)} ชิ้น` },
  { label: 'รายได้จากวิดีโอ', value: (p) => p.video_share, show: (v) => `${v}%`, neutral: true },
  { label: 'คอนเวอร์ชันของครีเอเตอร์', value: (p) => p.creator_conversion, show: (v) => `${v.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%` },
];
/** The days the figures cover and when they were collected. */
const collected = (brand: HomeBrand) => brand.run_date
  ? `${brand.date_range ? `ยอดช่วง ${formatDays(...brand.date_range)} ` : ''}เก็บเมื่อ ${formatDay(new Date(brand.run_date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }))}` : '';

/** The chosen products side by side in 3D, ours on the red stand; drag to turn them. */
function Duel({ brands, items, all }: { brands: DuelBrand[]; items: (DuelItem | undefined)[]; all: DuelBrand[] }) {
  // A product without its own model gets the stand-in, never another product's model.
  const ids = brands.map((brand, index) => items[index]?.model ?? (items[index] ? plainModel : towerModel)(brand.brand_name, all.indexOf(brand)));
  const red = Math.max(0, brands.findIndex((brand) => brand.own_profile_id != null));
  const { host, state } = useStage('viewer', () => ({ ids, red }), `${ids.join()}:${red}`);
  if (state === 'failed') return null;
  return <div className="sv-duel" role="img" aria-label={`โมเดล 3D ของ ${brands.map((brand) => brand.brand_name).join(' กับ ')}`}>
    <div ref={host} className="sugar-stage" />
    {ids.some((id) => id.startsWith('plain|')) && <p>ชิ้นที่มีแต่ชื่อแบรนด์เป็นหุ่นจำลอง ไม่ใช่สินค้าจริง</p>}
  </div>;
}

/** `team` may read what we wrote about our own brands. */
export function ComparePage({ team }: { team: boolean }) {
  const [overview, setOverview] = useState<Overview | undefined>(() => readCache<Overview>('brands'));
  const [themes, setThemes] = useState<HomeTheme[]>();
  const [error, setError] = useState('');
  const [profiles, setProfiles] = useState<BrandProfile[] | undefined>(() => team ? readCache<BrandProfile[]>('own-brands') : []);
  const [ownError, setOwnError] = useState('');
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => {
      setOverview(result); setError('');
      writeCache('brands', result);
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!team) return;
    const controller = new AbortController();
    api<{ brands: BrandProfile[] }>('content/brands/', { signal: controller.signal }).then((result) => {
      setProfiles(result.brands); setOwnError('');
      writeCache('own-brands', result.brands);
    }).catch((failure) => { if (!controller.signal.aborted) { setProfiles((kept) => kept ?? []); setOwnError(errorMessage(failure)); } });
    return () => controller.abort();
  }, [team]);

  const { ours, rivals } = useMemo(() => duelBrands(overview?.brands ?? [], profiles ?? []), [overview, profiles]);
  const brands = useMemo(() => [...rivals, ...ours], [ours, rivals]);
  const chosen = useMemo(() => pickBrands((params.get('brands') ?? '').split(',').map(Number).filter(Boolean), ours, rivals, MAX), [params, ours, rivals]);
  const chosenIds = chosen.map((brand) => brand.brand_id);
  const setChosen = (ids: number[]) => setParams({ brands: ids.join(',') }, { replace: true });
  const choices = useMemo(() => chosen.map((brand) => duelItems(brand).slice(0, 9)), [chosen]);
  const items = chosen.map((brand, index) => choices[index].find((item) => item.key === picked[brand.brand_id]) ?? choices[index][0] as DuelItem | undefined);
  const shots = useShots(choices.flat().flatMap((item) => item.model ?? []));

  const names = chosen.filter((brand) => brand.run_date).map((brand) => brand.brand_name).join(',');
  useEffect(() => {
    if (!names) return setThemes([]);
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

  if (!overview || !profiles) return <section className="home-wrap sv-compare">{error ? <p className="sv-compare__error">{error}</p> : <Loading label="กำลังโหลดแบรนด์" />}</section>;

  const columns = { '--n': chosen.length } as CSSProperties;
  const empty = <span className="sv-compare__none">ยังไม่มีข้อมูล</span>;
  // What a brand lacks altogether is said once, under its name or in the section's heading; its cells there are only a dash.
  const dash = <span className="sv-compare__none"><span aria-hidden="true">–</span><span className="sr-only">ยังไม่มีข้อมูล</span></span>;
  const blanks = new Set<ReactNode>([empty, dash]);
  const reason = (text: string) => { const cell = <span className="sv-compare__none">{text}</span>; blanks.add(cell); return cell; };
  const noSales = (brand: HomeBrand) => !!brand.run_date && brand.sales_total == null;
  const joined = (list: string[]) => list.join(' และ ');
  const missing: string[] = [];
  /** `text` rows read as sentences: with three brands on a phone they go one brand after another. */
  const row = (label: string, cell: (brand: DuelBrand, index: number) => ReactNode, { best, text }: { best?: (index: number) => boolean; text?: boolean } = {}) => {
    const cells = chosen.map(cell);
    // A row nobody has anything for is named once at the end instead.
    if (cells.every((content) => blanks.has(content))) { missing.push(label); return null; }
    return <div key={label} className="sv-cmp">
      <h3>{label}</h3>
      <div className="sv-cols" data-text={text || undefined} style={columns}>{chosen.map((brand, index) => <div key={brand.brand_id} data-best={best?.(index) || undefined}>
        {text && <b className="sv-cmp__who">{brand.brand_name}</b>}{cells[index]}</div>)}</div>
    </div>;
  };
  const part = (title: string, source: string, notes: ReactNode[], rows: ReactNode[]) => rows.some(Boolean) && <><h2 className="sv-compare__part">{title} <small>{source}</small>{notes}</h2>{rows}</>;
  const note = (text: string, about: string[]) => !!about.length && about.length < chosen.length && <small key={text} className="sv-compare__lack">{text}{joined(about)}</small>;
  const list = (items: ReactNode[] | undefined, blank = empty) => items && items.length ? <ul>{items.slice(0, 3).map((item, index) => <li key={index}>{item}</li>)}</ul> : blank;
  /** One figure per brand; the highest is red unless the figure is not a contest or two brands share it. */
  const figures = (label: string, values: (number | null)[], show: (value: number, brand: HomeBrand) => string, blank: (brand: HomeBrand, index: number) => ReactNode, neutral?: boolean, note?: (brand: HomeBrand) => ReactNode) => {
    const most = Math.max(0, ...values.map((value) => value ?? 0));
    const alone = values.filter((value) => value === most).length === 1 && values.filter((value) => value != null).length > 1;
    const leads = (index: number) => !neutral && alone && most > 0 && values[index] === most;
    return row(label, (brand, index) => {
      const value = values[index];
      return value == null ? blank(brand, index) : <><strong>{show(value, brand)}</strong>{leads(index) && <span className="sr-only">สูงสุด</span>}
        {!neutral && <Meter share={barShare(value, most)} />}{note?.(brand)}</>;
    }, { best: leads });
  };
  const verdict = compareVerdict(chosen);
  const rate = (brand: HomeBrand) => `${itemsPerThousandViews(brand)!.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น`;
  const lookFirst = verdict && bestSeller(verdict.seller.all_clips);
  const uneven = unevenData(chosen);
  const counted = chosen.filter((brand) => brand.run_date), waiting = chosen.filter((brand) => !brand.run_date);
  // Said once in the heading when every brand shares it, under each brand when they do not.
  const shared = counted.length && counted.every((brand) => collected(brand) === collected(counted[0])) ? collected(counted[0]) : '';
  const sameCount = counted.every((brand) => brand.clip_count === counted[0].clip_count);
  const totalOf = sameCount ? `รวม ${counted[0]?.clip_count} คลิป` : 'รวมทุกคลิปที่เก็บ';
  const withOurs = chosen.some((brand) => brand.own);
  const lesson = !waiting.length ? undefined : verdict?.seller ?? counted.find((brand) => bestSeller(brand.all_clips));
  const lessonClip = lesson && bestSeller(lesson.all_clips);

  const salesRows = productMetrics.map((metric) => figures(metric.label, items.map((item) => item?.sold ? metric.value(item.sold) : null), metric.show, (_, index) => items[index]?.sold ? empty : dash, metric.neutral));
  const unsold = salesRows.some(Boolean) && note('ไม่มียอด เพราะคลิปที่เก็บรอบนี้ไม่ได้ขาย ', items.flatMap((item, index) => item && !item.sold && chosen[index].run_date ? item.name : []));
  const clipRows = <>
    {metrics.map((metric) => figures(metric.total ? `${metric.label}${totalOf}` : metric.label, chosen.map(metric.value), metric.show, (brand) => !brand.run_date || (metric.sold && noSales(brand)) ? dash : metric.none ? reason(metric.none) : empty,
      metric.neutral || (metric.total && !!uneven.length), (brand) => {
      const count = metric.count?.(brand);
      return <>{metric.note?.(brand) && <small>{metric.note(brand)}</small>}
        {count != null && count < brand.clip_count && <small>จาก {count} ใน {brand.clip_count} คลิป</small>}</>;
    }))}
    {row('คลิปที่ขายเก่งที่สุดเทียบกับจำนวนคนดู', (brand) => {
      const clip = bestSeller(brand.all_clips);
      return clip ? <><Link className="sv-compare__link" to={`/clips/${clip.id}?report=run:${brand.run_id}`}>{clip.title || 'คลิปไม่มีชื่อ'}</Link>
        <small>{clip.sales!.toLocaleString('th-TH')} ชิ้น จาก {shortNumber(clip.views)} วิว</small></> : !brand.run_date || noSales(brand) ? dash : empty;
    }, { text: true })}
  </>;
  const openings = row('วิธีเปิดคลิปที่ใช้บ่อย', (brand) => !brand.run_date ? dash : themes === undefined ? <span className="sv-compare__none">กำลังโหลด…</span>
    : list(themesFor(brand).map((theme) => <>{theme.name} <small>{theme.count} คลิป</small></>), reason(brand.analyzed_count ? 'ผลวิเคราะห์ยังไม่บอกวิธีเปิดคลิป' : 'ยังไม่ได้วิเคราะห์คลิป')), { text: true });
  const noItems = chosen.filter((_, index) => !choices[index].length);
  const itemBlank = (index: number) => choices[index].length ? empty : dash;
  const noIdentity = chosen.filter((brand) => !brand.own && !brand.profile);
  const identityBlank = (brand: DuelBrand) => noIdentity.includes(brand) ? dash : empty;

  return <section className="sv-compare" aria-labelledby="compare-title">
    <header className="home-wrap sv-compare__intro">
      <div><h1 id="compare-title">เปรียบเทียบแบรนด์</h1>
        {shared && <p>{shared}</p>}</div>
      {chosen.length < MAX && brands.length > chosen.length && <button type="button" className="btn"
        onClick={() => setChosen([...chosenIds, brands.find((brand) => !chosenIds.includes(brand.brand_id))!.brand_id])}>
        <Plus size={18} aria-hidden="true" /> เพิ่มแบรนด์</button>}
    </header>
    <Duel brands={chosen} items={items} all={brands} />
    {error && <p className="home-wrap sv-compare__error" role="alert">อัปเดตข้อมูลไม่สำเร็จ: {error} กำลังแสดงข้อมูลเดิม</p>}
    {ownError && <p className="home-wrap sv-compare__error" role="alert">โหลดข้อมูลแบรนด์เราไม่สำเร็จ: {ownError}</p>}

    <div className="sv-vs"><div className="home-wrap sv-cols" style={columns}>
      {chosen.map((brand, index) => <div key={brand.brand_id}>
        <div className="sv-vs__pick">
          <Select aria-label={`แบรนด์ที่ ${index + 1}`} value={String(brand.brand_id)}
            onChange={(event) => setChosen(chosenIds.map((id, at) => at === index ? Number(event.target.value) : id))}>
            {([['แบรนด์ของเรา', ours], ['คู่แข่งหลัก', rivals.filter((option) => featuredRank(option.brand_name) >= 0)],
              ['คู่แข่งอื่น', rivals.filter((option) => featuredRank(option.brand_name) < 0)]] as const).filter(([, options]) => options.length).map(([group, options]) => <optgroup key={group} label={group}>
              {options.map((option) => <option key={option.brand_id} value={String(option.brand_id)}
                  disabled={option.brand_id !== brand.brand_id && chosenIds.includes(option.brand_id)}>{option.brand_name}</option>)}
            </optgroup>)}
          </Select>
          {chosen.length > 2 && <button type="button" aria-label={`เอา ${brand.brand_name} ออก`}
            onClick={() => setChosen(chosenIds.filter((id) => id !== brand.brand_id))}><X size={18} aria-hidden="true" /></button>}
        </div>
      </div>)}
    </div></div>

    <div className="home-wrap">
      <div className="sv-cols sv-picks" style={columns}>{chosen.map((brand, index) => <div key={brand.brand_id}>
        {choices[index].length > 1 && <div role="group" aria-label={`เลือกสินค้าของ ${brand.brand_name}`}>{choices[index].map((item) =>
          <button key={item.key} type="button" aria-pressed={item === items[index]} aria-label={item.name} title={item.name}
            onClick={() => setPicked({ ...picked, [brand.brand_id]: item.key })}><Shot item={item} shots={shots} /></button>)}</div>}
        <p>{brand.own_profile_id != null && <b className="brand-own">ของเรา</b>}<span>{items[index]?.name}</span></p>
      </div>)}</div>
      <div className="sv-cols sv-basis" style={columns}>{chosen.map((brand) => <p key={brand.brand_id}>
        {brand.run_date ? <><span>{brand.clip_count} คลิป{!!brand.ad_count && ` (โฆษณา ${brand.ad_count})`}</span> <span>วิเคราะห์แล้ว {brand.analyzed_count}/{brand.clip_count}</span>{' '}
          {noSales(brand) && <><span>ไม่มียอดขายในรอบนี้</span>{' '}</>}
          {!shared && <><span>{collected(brand)}</span>{' '}</>}
          <Link className="sv-compare__link" to={'/clips?' + new URLSearchParams({ brand: brand.brand_name, ...(brand.run_id && { run: brand.run_id }) })}>ดูคลิป</Link></> : <><span>ยังไม่มีคลิปในระบบ</span>{' '}
          {brand.own && <Link className="sv-compare__link" to={`/brands?id=${brand.own.id}`}>ดูข้อมูลแบรนด์</Link>}</>}
      </p>)}</div>
      {!!uneven.length && <Notice tone="warn">{uneven.join(' และ')} ยอดรวมจึงเทียบกันตรง ๆ ไม่ได้ ให้ดูค่าเฉลี่ยและชิ้นที่ขายได้ต่อ 1,000 วิวแทน</Notice>}

      {lesson && lessonClip && <section className="sv-verdict">
        <h2>ดูวิธีขายของ {lesson.brand_name} ก่อนวางแผนให้ {waiting[0].brand_name}</h2>
        <p>คลิปที่ขายเก่งที่สุดคือ <Link className="sv-compare__link" to={`/clips/${lessonClip.id}?report=run:${lesson.run_id}`}>{lessonClip.title || 'คลิปไม่มีชื่อ'}</Link> ขายได้ {lessonClip.sales!.toLocaleString('th-TH')} ชิ้น จาก {shortNumber(lessonClip.views)} วิว</p>
      </section>}
      {verdict && !waiting.length && <section className="sv-verdict">
        <h2>{verdict.seller === verdict.watched ? `${verdict.seller.brand_name} นำทั้งวิวและการขายต่อวิว`
          : `${verdict.watched.brand_name} คนดูเยอะกว่า แต่ ${verdict.seller.brand_name} ขายต่อวิวได้มากกว่า`}</h2>
        <p>{verdict.seller.brand_name} ขายได้ {rate(verdict.seller)} ต่อ 1,000 วิว เทียบกับ {verdict.last.brand_name} ที่ {rate(verdict.last)}
          {lookFirst && <> คลิปที่ควรดูก่อนคือ <Link className="sv-compare__link" to={`/clips/${lookFirst.id}?report=run:${verdict.seller.run_id}`}>{lookFirst.title || 'คลิปไม่มีชื่อ'}</Link></>}</p>
      </section>}

      {!waiting.length && clipRows}

      {part(withOurs ? 'เทียบสินค้า' : 'สินค้าที่ขายในคลิป', withOurs ? 'จุดขายของเราจากหน้า Our Brand ยอดขายจาก Kalodata' : 'ยอดของสินค้าทุกช่องทาง 30 วันล่าสุด จาก Kalodata',
        [note('ยังไม่ได้เก็บสินค้าของ ', noItems.map((brand) => brand.brand_name)), !waiting.length && unsold], [
        row('สินค้า', (_, index) => { const item = items[index]; if (!item) return itemBlank(index);
          const Box = item.link ? 'a' : 'div';
          return <Box className="sv-compare__product" {...(item.link && { href: item.link, target: '_blank', rel: 'noreferrer' })} title={item.name}>
            {(item.image || item.model) && <Shot item={item} shots={shots} />}
            <span><b>{item.name}</b><small>{item.sold ? `ใช้ใน ${item.sold.clip_count} คลิป` : item.kind}</small></span></Box>; }, { text: true }),
        row('ราคา', (_, index) => items[index]?.prices.length ? items[index].prices.map(({ now, usual, source }) => <div key={source} className="sv-compare__price">
          <strong>{baht(now)}</strong>{withOurs && <small>ใน {source}</small>}{usual && <small>ปกติ {baht(usual)}</small>}</div>) : itemBlank(index)),
        ...(waiting.length ? [] : salesRows),
        row('จุดขายของสินค้า', (_, index) => list(items[index]?.points, itemBlank(index)), { text: true }),
        row(withOurs ? 'สินค้าอื่น' : 'สินค้าอื่นในคลิป', (brand, index) => brand.products?.length === 1 && !brand.own && brand.products[0].clip_count === brand.clip_count
          ? <span className="sv-compare__none">{brand.clip_count > 1 ? `ทั้ง ${brand.clip_count} คลิปขายสินค้าเดียวกัน` : 'มีคลิปเดียว'}</span>
          : list(choices[index].filter((item) => item !== items[index]).map((item) =>
            <><span className="sv-compare__clamp1">{item.name}</span> <small>{item.sold ? `${item.sold.clip_count} คลิป` : item.price && baht(item.price.now)}</small></>), choices[index].length === 1 ? reason('มีสินค้าเดียว') : itemBlank(index)), { text: true }),
      ])}

      {part('ตัวตนแบรนด์', withOurs ? 'แบรนด์เราจากหน้า Our Brand คู่แข่งจากข้อมูลออนไลน์' : 'จากข้อมูลออนไลน์',
        [note('ยังไม่มีข้อมูลตัวตนของ ', noIdentity.map((brand) => brand.brand_name))], [
        row('แบรนด์นี้คือ', (brand) => brand.own?.data.about || brand.profile?.character ? <p>{brand.own?.data.about || brand.profile?.character}</p> : identityBlank(brand), { text: true }),
        row('จุดแข็ง', (brand) => list(brand.own ? lines(brand.own.data.highlights) : brand.profile?.strengths, identityBlank(brand)), { text: true }),
        row('ทำไมคนเลือก', (brand, index) => { const item = items[index];
          return brand.own && item?.problem ? <p>แก้ปัญหา “{item.problem}” {item.benefit}</p> : brand.profile?.why ? <p>{brand.profile.why}</p> : identityBlank(brand); }, { text: true }),
        row('ความน่าเชื่อถือของข้อมูล', (brand) => brand.own ? <span className="sv-compare__trust">ข้อมูลที่ทีมเราดูแล</span> : brand.profile
          ? <span className="sv-compare__trust" data-confidence={brand.profile.confidence}>{confidence[brand.profile.confidence]}</span> : identityBlank(brand), { text: true }),
        !waiting.length && openings,
      ])}
      {!!waiting.length && !!counted.length && <>
        <h2 className="sv-compare__part">ผลจากคลิปและยอดขาย <small>{joined(waiting.map((brand) => brand.brand_name))} ยังไม่มีคลิปในระบบ ตัวเลขจะขึ้นเองเมื่อดึงข้อมูลแล้ว</small>{unsold}</h2>
        {clipRows}{openings}{salesRows}</>}
      {!!missing.length && <p className="sv-compare__missing">แบรนด์ที่เลือกยังไม่มีข้อมูล: {missing.join(', ')}</p>}
    </div>
  </section>;
}
