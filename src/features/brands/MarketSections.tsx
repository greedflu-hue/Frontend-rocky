import { useEffect, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { amount, durationText, price } from '../../lib/clipMetrics';
import { errorMessage, formatDate, formatDay } from '../../lib/presentation';
import { readCache, writeCache } from '../../lib/tabCache';
import type { BrandProduct, HomeBrand } from '../home/BrandTable';
import { itemsPerThousandViews, shortNumber } from '../home/homeTable';

type Overview = { brands: HomeBrand[] };
const confidenceLabels = { high: 'แหล่งข้อมูลตรงกัน', medium: 'ข้อมูลบางส่วนไม่ตรงกัน', low: 'ยังยืนยันไม่ได้' };

/** The brands of the home page, from this tab's last answer first. */
export function useHomeBrands() {
  const [brands, setBrands] = useState(() => readCache<Overview>('brands')?.brands);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api<Overview>('home/brand-insights/', { signal: controller.signal }).then((result) => { setBrands(result.brands); writeCache('brands', result); setError(''); })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);
  return { brands, error };
}

/** Links from a brand's page to its AI summary and the compare page. */
export function MarketActions({ brand }: { brand: HomeBrand }) {
  if (!brand.run_id) return null;
  return <><Link className="btn btn--primary" to={brand.source_url || `/brand-summary?run=${brand.run_id}&brand=${brand.brand_id}`}>อ่านบทสรุป AI</Link>
    <Link className="btn" to={`/compare?brands=${brand.brand_id}`}>เทียบกับแบรนด์อื่น</Link></>;
}

/** What the scraper and online research know about a brand. */
export function MarketSections({ brand }: { brand: HomeBrand }) {
  const { profile, products = [], all_clips: clips = [] } = brand;
  const rate = itemsPerThousandViews(brand);
  const figures = [
    ['วิวเฉลี่ยต่อคลิป', brand.average_views != null && `${shortNumber(brand.average_views)} วิว`],
    ['ชิ้นที่ขายได้', brand.sales_total != null && `${shortNumber(brand.sales_total)} ชิ้น`],
    ['รายได้', brand.revenue_total != null && `฿${shortNumber(brand.revenue_total)}`],
    ['ขายต่อ 1,000 วิว', rate != null && `${rate.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น`],
    ['ความยาวเฉลี่ย', !!brand.average_seconds && durationText(brand.average_seconds)],
  ].filter(([, text]) => text);
  return <>
    {profile && <section className="brand-block brand-online"><h2>จุดเด่นแบรนด์จากข้อมูลออนไลน์</h2>
      <p className="brand-block__note">{confidenceLabels[profile.confidence]} · ค้นเมื่อ {formatDay(profile.checked)}</p>
      <div><div>{profile.character && <p><strong>{profile.character}</strong></p>}{profile.why && <p>{profile.why}</p>}</div>
        {!!profile.strengths.length && <ul className="brand-dots">{profile.strengths.map((point) => <li key={point}>{point}</li>)}</ul>}</div>
      {profile.caveat && <p className="brand-online__caveat"><b>ข้อควรระวัง</b> {profile.caveat}</p>}
      {!!profile.sources.length && <p className="brand-block__note">ที่มา: {profile.sources.map(([title, url]) => <a key={url} href={url} target="_blank" rel="noreferrer noopener">{title}</a>)}</p>}</section>}
    {!!products.length && <section className="brand-block"><h2>สินค้าที่ขายในคลิป</h2>
      <p className="brand-block__note">ยอดของสินค้าทุกช่องทาง{products[0].date_label && ` ช่วง ${products[0].date_label}`} ไม่ใช่ยอดจากคลิปอย่างเดียว</p>
      <ul className="brand-sold">{products.map((product) => <SoldProduct key={product.id} product={product} />)}</ul></section>}
    <section className="brand-block"><h2>คลิปของ {brand.brand_name}</h2>
      {brand.run_date && <p className="brand-block__note">ข้อมูลรอบ {formatDate(brand.run_date)}</p>}
      {!!figures.length && <dl className="brand-figures">{figures.map(([label, text]) => <div key={String(label)}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
      {clips.length ? <ul className="brand-clips">{clips.map((clip) => <li key={clip.id}><Link to={`/clips/${clip.id}?report=run:${brand.run_id}`}>
        <ClipPicture url={clip.cover} /><b>{clip.title || 'คลิปไม่มีชื่อ'}</b>
        <small>{clip.views != null && `${shortNumber(clip.views)} วิว`}{clip.sales != null && ` · ขายได้ ${clip.sales.toLocaleString('th-TH')} ชิ้น`}</small></Link></li>)}</ul>
        : <p>ยังไม่มีคลิปของแบรนด์นี้</p>}</section>
  </>;
}

function ClipPicture({ url }: { url?: string }) {
  const [broken, setBroken] = useState<string>();
  return <span className="brand-clips__cover" aria-hidden="true">{url && broken !== url
    ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(url)} /> : <Clapperboard size={28} />}</span>;
}

function SoldProduct({ product }: { product: BrandProduct }) {
  const facts = [
    ['ราคา', product.price && price(product.price)], ['ขายได้', product.units_label && amount(product.units_label, 'ชิ้น')], ['รายได้', product.revenue_label && amount(product.revenue_label)],
    ['จากวิดีโอ', product.video_share != null && `${product.video_share}%`], ['คะแนน', product.rating], ['ค่าคอมมิชชัน', product.commission],
    ['คอนเวอร์ชัน', product.creator_conversion != null && `${product.creator_conversion.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%`],
  ].filter(([, text]) => text);
  const attributes = Object.entries(product.attributes ?? {});
  return <li>{product.image_url ? <img src={product.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} /> : <span />}
    <div><a href={product.url} target="_blank" rel="noreferrer noopener">{product.name}</a>
      <dl>{facts.map(([label, text]) => <div key={String(label)}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
      {!!(attributes.length || product.selling_points.length) && <details><summary>จุดขายและคุณสมบัติ</summary>{!!product.selling_points.length && <ul className="brand-dots">{product.selling_points.map((point) => <li key={point}>{point}</li>)}</ul>}<dl>{attributes.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{String(text)}</dd></div>)}</dl></details>}</div></li>;
}
