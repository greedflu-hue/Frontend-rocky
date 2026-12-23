import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { HomeBrand } from '../home/BrandTable';
import { Segmented } from '../home/HomeParts';
import { itemsPerThousandViews, shortNumber } from '../home/homeTable';
import { brandModels, cubeUnit, towerModel, towerNames } from './brandModels';
import { useStage } from './useStage';
import '../../styles/sugar.css';

const metrics = {
  views: { tab: 'วิวเฉลี่ย', long: 'วิวเฉลี่ยต่อคลิป', read: (brand: HomeBrand) => brand.average_views, show: (value: number) => `${shortNumber(value)} วิว` },
  sales: { tab: 'ยอดขาย', long: 'ยอดขายรวม', read: (brand: HomeBrand) => brand.sales_total, show: (value: number) => `${shortNumber(value)} ชิ้น` },
  revenue: { tab: 'รายได้', long: 'รายได้รวม', read: (brand: HomeBrand) => brand.revenue_total ?? null, show: (value: number) => `฿${shortNumber(value)}` },
  rate: { tab: 'ขายต่อพันวิว', long: 'ชิ้นที่ขายได้ต่อ 1,000 วิว', read: itemsPerThousandViews, show: (value: number) => `${value.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น` },
};
type Metric = keyof typeof metrics;
const tabs = Object.entries(metrics).map(([value, { tab }]) => ({ value: value as Metric, label: tab }));

/** The brands as towers of sugar cubes, one cube per `unit` of the chosen figure. */
export function BrandShelf({ brands }: { brands: HomeBrand[] }) {
  const [metric, setMetric] = useState<Metric>('views');
  const [picked, setPicked] = useState<number>();
  const labels = useRef(new Map<number, HTMLButtonElement>());
  const { long, read, show } = metrics[metric];
  const ranked = [...brands].sort((a, b) => (read(b) ?? -1) - (read(a) ?? -1));
  const chosen = brands.find((brand) => brand.brand_id === picked) ?? ranked[0];
  const names = towerNames(brands.map((brand) => brand.brand_name));
  const unit = cubeUnit(read(ranked[0]) ?? 0);
  const values = new Map(brands.map((brand) => [brand.brand_id, read(brand) ?? 0]));
  const value = ({ id }: { id: number }) => values.get(id) ?? 0;
  const { host, controls, state } = useStage('shelf', () => ({
    brands: brands.map((brand, order) => ({ id: brand.brand_id, model: towerModel(brand.brand_name, order) })),
    value, unit, selected: chosen.brand_id, onPick: setPicked,
    onFrame: (list) => list.forEach(({ id, at }) => { const label = labels.current.get(id); if (label) label.style.transform = `translate(${at[0].toFixed(1)}px,${(at[1] + 6).toFixed(1)}px)`; }),
  }), brands.map((brand) => brand.brand_id).join());

  const figures = [...values.values()].join();
  useEffect(() => { controls.current?.set(value, unit); }, [figures, unit, state]);
  useEffect(() => { controls.current?.select(chosen.brand_id); }, [chosen.brand_id, state]);

  const figure = read(chosen), rank = ranked.indexOf(chosen) + 1;
  const about = chosen.profile?.character || chosen.highlight;
  const rival = ranked.find((brand) => brand !== chosen);
  return <section className="sugar-shelf" aria-label="อันดับแบรนด์" data-state={state}>
    <div className="sugar-shelf__pick" aria-live="polite">
      <h2>{chosen.brand_name}</h2>
      <p className="sugar-shelf__figure">{figure == null ? 'ยังไม่มีข้อมูล' : show(figure)}</p>
      <p><b>{figure == null ? long : `อันดับ ${rank} จาก ${brands.length}`}</b>{figure != null && ` ด้าน${long}`}</p>
      {about && <p className="sugar-shelf__about">{about}</p>}
      <div className="sugar-shelf__actions">
        <Link className="btn btn--primary" to={`/clips?brand=${encodeURIComponent(chosen.brand_name)}`}>ดูคลิปแบรนด์นี้</Link>
        {rival && <Link className="btn" to={`/compare?brands=${chosen.brand_id},${rival.brand_id}`}>เทียบกับแบรนด์อื่น</Link>}
      </div>
    </div>
    <div className="sugar-shelf__metric">
      <Segmented label="เลือกตัวเลขที่ใช้จัดอันดับ" value={metric} options={tabs} onChange={(next) => { setMetric(next); setPicked(undefined); }} />
      <span className="sugar-shelf__unit">1 ก้อน = {show(unit)}</span>
    </div>
    <div className="sugar-shelf__stage">
      <div ref={host} className="sugar-stage" />
      <div className="sugar-shelf__labels" style={{ '--towers': brands.length } as CSSProperties}>{brands.map((brand, index) => { const own = read(brand);
        return <button key={brand.brand_id} type="button" aria-pressed={brand === chosen} title={brand.brand_name} onClick={() => setPicked(brand.brand_id)}
          ref={(element) => { if (element) labels.current.set(brand.brand_id, element); else labels.current.delete(brand.brand_id); }}>
          <b>{names[index]}</b><span>{own == null ? '—' : show(own)}</span></button>; })}</div>
    </div>
    <div className="sugar-shelf__step">
      <button type="button" aria-label="แบรนด์ก่อนหน้า" onClick={() => controls.current?.move(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
      <button type="button" aria-label="แบรนด์ถัดไป" onClick={() => controls.current?.move(1)}><ChevronRight size={20} aria-hidden="true" /></button>
    </div>
    {brands.some((brand) => !brandModels(brand.brand_name).length) && <p className="sugar-shelf__note">ชิ้นที่มีแต่ชื่อแบรนด์เป็นหุ่นจำลอง ไม่ใช่สินค้าจริง</p>}
  </section>;
}
