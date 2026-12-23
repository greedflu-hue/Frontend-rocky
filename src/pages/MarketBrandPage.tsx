import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { Loading } from '../components/Loading';
import { BrandHero } from '../features/brands/BrandHero';
import { MarketActions, MarketSections, useHomeBrands } from '../features/brands/MarketSections';
import { marketItems } from '../features/brands/showcase';
import { useShots } from '../features/sugar/ProductViewer';
import { towerModel } from '../features/sugar/brandModels';
import { amount, price } from '../lib/clipMetrics';

/** A brand found by the scraper: what it sells, what online research says, and its clips. */
export function MarketBrandPage() {
  const id = Number(useParams().id);
  const { brands, error } = useHomeBrands();
  const [picked, setPicked] = useState('');
  const brand = brands?.find((entry) => entry.brand_id === id);
  const items = brand ? marketItems(brand, price, amount) : [];
  const shots = useShots([]);
  const back = <Link className="btn" to="/"><ArrowLeft size={16} aria-hidden="true" />กลับหน้าแรก</Link>;
  if (!brand) return <div className="home-wrap run-page">{error ? <Alert>{error}</Alert> : brands ? <><p>ไม่พบแบรนด์นี้</p>{back}</> : <Loading label="กำลังโหลดแบรนด์" />}</div>;
  return <>
    <BrandHero key={id} name={brand.brand_name} lead={brand.profile?.character} items={items} current={items.find((item) => item.key === picked) ?? items[0]}
      standIn={towerModel(brand.brand_name, brand.brand_id)} shots={shots} onPick={setPicked} bar={back}><MarketActions brand={brand} /></BrandHero>
    <div className="home-wrap brand-page">{error && <Alert>{error}</Alert>}<MarketSections brand={brand} /></div>
  </>;
}
