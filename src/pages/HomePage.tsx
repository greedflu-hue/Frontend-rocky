import { ArrowUpRight, RefreshCw, Search, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Runs } from '../api';
import { BrandTable, type HomeBrand } from '../features/home/BrandTable';
import { SectionHead, Segmented, Ticker } from '../features/home/HomeParts';
import { LineCardDialog, type LineTarget } from '../features/home/LineCardDialog';
import { ThemeRows, type HomeTheme } from '../features/home/ThemeSection';
import { percent, rankThemes } from '../features/home/homeTable';
import { missingBrands, type MissingBrands } from '../features/home/missingBrands';
import { BrandShelf } from '../features/sugar/BrandShelf';
import { byFeatured, featuredBrands as featured, featuredRank } from '../lib/featuredBrands';
import { isActiveJob } from '../lib/jobStatus';
import { errorMessage, formatDate } from '../lib/presentation';
import { readCache, writeCache } from '../lib/tabCache';

type Overview = { brands: HomeBrand[]; model: string; max_output_tokens: number };
type Themes = { themes: HomeTheme[]; clip_count: number; analyzed_count: number; classified_count: number; updated_at: string | null; all?: boolean };

const whole = (value: number) => Math.round(value).toLocaleString('th-TH');

/** The brands the page is about: the team's competitor list and our own. */
const isMain = (brand: HomeBrand) => !!brand.own_profile_id || featuredRank(brand.brand_name) >= 0;

export function HomePage({ team }: { team: boolean }) {
  const [overview, setOverview] = useState<Overview | undefined>(() => readCache<Overview>('brands'));
  const [themes, setThemes] = useState<Themes | undefined>(() => readCache<Themes>('themes-featured'));
  const [missing, setMissing] = useState<MissingBrands[]>([]);
  const [error, setError] = useState('');
  const [themesError, setThemesError] = useState('');
  const [overviewVersion, setOverviewVersion] = useState(0);
  const [themesVersion, setThemesVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string>();
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [lineTarget, setLineTarget] = useState<LineTarget | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setRefreshing(true);
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setOverview(result); writeCache('brands', result); setError(''); setUpdatedAt(new Date().toISOString());
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setRefreshing(false); });
    // Only an extra warning: when this request fails the page keeps what it last knew.
    api<Runs>('runs/', { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setMissing(missingBrands(result));
    }).catch(() => {});
    return () => controller.abort();
  }, [overviewVersion]);

  const ours = (overview?.brands ?? []).filter((brand) => brand.own_profile_id).map((brand) => brand.brand_name).join(',');
  useEffect(() => {
    const controller = new AbortController();
    const scope = showAll ? '' : `?brands=${encodeURIComponent([...featured, ...(ours ? [ours] : [])].join(','))}`;
    const name = showAll ? 'themes-all' : 'themes-featured';
    const cached = readCache<Themes>(name);
    if (cached) setThemes((current) => current?.all === showAll ? current : cached);
    api<Themes>(`home/themes/${scope}`, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) { const next = { ...result, all: showAll }; setThemes(next); writeCache(name, next); setThemesError(''); }
    }).catch((failure) => { if (!controller.signal.aborted) setThemesError(errorMessage(failure)); });
    return () => controller.abort();
  }, [themesVersion, showAll, ours]);

  // Themes are regrouped on the server from the newest reports, so a slow poll keeps them current.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!document.hidden) setThemesVersion((value) => value + 1);
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, [themes]);

  // Keep brand statuses current: often while a job runs, slowly otherwise, never in a hidden tab.
  const live = !!overview?.brands.some((brand) => isActiveJob(brand.status));
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!document.hidden) setOverviewVersion((value) => value + 1);
    }, live ? 10_000 : 60_000);
    return () => window.clearTimeout(timer);
  }, [overview, live]);

  // Coming back to the tab fetches at once, so a finished job shows without a reload.
  useEffect(() => {
    const onShow = () => {
      if (document.hidden) return;
      setOverviewVersion((value) => value + 1);
      setThemesVersion((value) => value + 1);
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);

  function refreshAll() {
    setOverviewVersion((value) => value + 1);
    setThemesVersion((value) => value + 1);
  }

  const query = search.trim().toLocaleLowerCase();
  const allBrands = overview?.brands ?? [];
  const brands = [...allBrands].sort(byFeatured).filter((brand) => {
    const name = brand.brand_name.toLocaleLowerCase();
    return name.includes(query) && (showAll || !!query || isMain(brand));
  });
  const clipTotal = brands.reduce((sum, brand) => sum + brand.clip_count, 0);
  const analyzedTotal = brands.reduce((sum, brand) => sum + brand.analyzed_count, 0);
  const themeList = themes?.themes ?? [];
  const { bySales, ranked: [best] } = rankThemes(themeList);
  const newest = brands.map((brand) => brand.run_date ?? '').sort().at(-1);
  // The table card holds at most 20 brands: the ones on screen that have a finished run.
  const sendable = brands.filter((brand) => brand.run_id).slice(0, 20).map((brand) => brand.brand_id);

  // Towers follow the chosen scope, not the search; with fewer than three main brands there is nothing to compare.
  const inScope = [...allBrands].sort((a, b) => Number(!!b.own_profile_id) - Number(!!a.own_profile_id) || byFeatured(a, b)).filter((brand) => brand.clip_count > 0);
  const main = inScope.filter(isMain);
  const shelf = (showAll || main.length < 3 ? inScope : main).slice(0, 10);

  return <div className="lux-home">
    <h1 className="sr-only">ภาพรวมแบรนด์และธีมคอนเทนต์</h1>
    {!!shelf.length && <BrandShelf brands={shelf} />}
    <div className="home-wrap lux-top">
      <Ticker live={live} items={[
        { label: showAll || query ? 'แบรนด์ที่แสดง' : 'แบรนด์หลัก', value: brands.length, format: whole },
        { label: 'คลิปที่เก็บ', value: clipTotal, format: whole },
        { label: 'วิเคราะห์แล้ว', value: percent(analyzedTotal, clipTotal), format: (value) => `${Math.round(value)}%` },
        { label: 'ธีมเด่น', value: themeList.length, format: whole },
      ]} />
    </div>

    <section className="lux-section home-wrap" aria-labelledby="brand-summary-title">
      <SectionHead title={showAll || query ? 'แบรนด์ในรอบล่าสุด' : 'แบรนด์หลักในรอบล่าสุด'} id="brand-summary-title"
        aside={<div className="lux-toolbar">
          <label className="lux-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">ค้นหาแบรนด์</span>
            <input type="search" value={search} placeholder="ค้นหาแบรนด์" onChange={(event) => setSearch(event.target.value)} />
            {search && <button type="button" aria-label="ล้างคำค้นหา" onClick={() => setSearch('')}><X size={14} aria-hidden="true" /></button>}
          </label>
          <Segmented label="ขอบเขตแบรนด์" value={showAll ? 'all' : 'featured'} onChange={(value) => setShowAll(value === 'all')}
            options={[{ value: 'featured', label: `แบรนด์หลัก${overview ? ` ${allBrands.filter(isMain).length}` : ''}` },
              { value: 'all', label: `ทั้งหมด${overview ? ` ${allBrands.length}` : ''}` }]} />
          <button type="button" className="lux-icon-btn" disabled={!sendable.length}
            onClick={() => setLineTarget({ brandIds: sendable })} aria-label="ส่งตารางนี้ทาง LINE" title="ส่งตารางนี้ทาง LINE">
            <Send size={16} aria-hidden="true" />
          </button>
          <button type="button" className="lux-icon-btn" onClick={refreshAll} disabled={refreshing}
            aria-label="อัปเดตข้อมูล" title={updatedAt ? `อัปเดตล่าสุด ${formatDate(updatedAt)}` : 'อัปเดตข้อมูล'}>
            <RefreshCw size={16} aria-hidden="true" data-spin={refreshing} />
          </button>
        </div>}>{newest && `ดึงข้อมูลล่าสุดเมื่อ ${formatDate(newest)} กดที่แบรนด์เพื่อดูจุดเด่นจากคลิปและไอเดียน่าลอง`}</SectionHead>
      {missing.map((group) => <div key={group.runId} className="lux-alert" role="status">
        <span>รอบ {formatDate(group.createdAt)} ยังไม่ได้คลิปของ {group.names.length} แบรนด์: <strong>{group.names.join(', ')}</strong> · ตารางยังแสดงข้อมูลล่าสุดที่มีอยู่</span>
        <Link to="/runs">ดูรอบการทำงาน <ArrowUpRight size={14} aria-hidden="true" /></Link>
      </div>)}
      {error && <div className="lux-alert" role="alert">
        <span>โหลดสรุปแบรนด์ไม่สำเร็จ: {error}{overview && ' · กำลังแสดงข้อมูลเดิม'}</span>
        <button type="button" onClick={() => setOverviewVersion((value) => value + 1)}>ลองอีกครั้ง</button>
      </div>}
      {(overview || !error) && <BrandTable brands={brands} loading={!overview} team={team} featuredRank={featuredRank}
        onLine={(brandId) => setLineTarget({ brandId })} />}
      {overview && !brands.length && <div className="lux-empty">{query ? `ไม่พบแบรนด์ที่ตรงกับ “${search.trim()}”`
        : allBrands.length && !showAll ? 'ยังไม่พบแบรนด์หลักในคลัง ลองเลือก “ทั้งหมด”' : 'ยังไม่มีแบรนด์ในคลัง'}</div>}
    </section>

    <section className="sv-themes" aria-labelledby="theme-summary-title"><div className="home-wrap">
      <h2 id="theme-summary-title">{!best ? 'สรุปธีมจากคลิป' : bySales ? `วิธีเปิดคลิปที่ขายได้ดีที่สุดคือ “${best.name}”` : `วิธีเปิดคลิปที่คนดูมากที่สุดคือ “${best.name}”`}</h2>
      {best && themes && <p>จัดกลุ่มจากช่วงเปิดของ {themes.classified_count} จาก {themes.clip_count} คลิปของ{themes.all ? 'ทุกแบรนด์' : 'แบรนด์หลัก'}{' '}
        {bySales ? 'เรียงตามชิ้นที่ขายได้ต่อ 1,000 วิว' : 'เรียงตามวิวกลางต่อคลิป'}</p>}
      {themesError && <div className="lux-alert" role="alert">
        <span>โหลดธีมไม่สำเร็จ: {themesError}{themes && ' · กำลังแสดงข้อมูลเดิม'}</span>
        <button type="button" onClick={() => setThemesVersion((value) => value + 1)}>ลองอีกครั้ง</button>
      </div>}
      {(themes || !themesError) && (themes && !themeList.length
        ? <p>ยังจัดกลุ่มไม่ได้ ต้องมีคลิปที่เปิดแบบเดียวกันอย่างน้อย 3 คลิป ตอนนี้รายงานบอกวิธีเปิดไว้ {themes.classified_count} จาก {themes.clip_count} คลิป</p>
        : themes ? <ThemeRows themes={themeList} /> : <p role="status">กำลังโหลดธีม…</p>)}
    </div></section>
    <LineCardDialog target={lineTarget} onClose={() => setLineTarget(null)} />
  </div>;
}
