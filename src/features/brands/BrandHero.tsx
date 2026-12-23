import { useState, type ReactNode } from 'react';
import { LinkedText } from '../../components/LinkedText';
import { ProductViewer } from '../sugar/ProductViewer';
import type { ShowItem } from './showcase';
import '../../styles/brand-page.css';

export function Shot({ item, shots }: { item: Pick<ShowItem, 'image' | 'model' | 'tint'>; shots: Record<string, string> }) {
  const url = item.image ?? shots[item.model ?? ''];
  return <span className="brand-shot" style={{ backgroundColor: item.tint }} aria-hidden="true">{url && <img key={url} src={url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</span>;
}

/** The top of a brand's page: the chosen product, what it does for the customer, and the brand's other products to pick. */
export function BrandHero({ name, badge, lead, items, current, standIn, shots, onPick, bar, staged, children }: {
  name: string; badge?: ReactNode; lead?: string; items: ShowItem[]; current?: ShowItem; standIn: string; shots: Record<string, string>;
  onPick: (key: string) => void; bar: ReactNode; children?: ReactNode;
  /** The page's own 3D stage draws the product behind this section. */
  staged?: boolean;
}) {
  const [broken, setBroken] = useState<string>();
  return <section className="brand-hero" style={staged ? undefined : { backgroundColor: current?.tint ?? '#f8d5d3' }}><div className="home-wrap">
    <div className="brand-hero__bar">{bar}</div>
    <div className="brand-hero__copy">
      <h1 tabIndex={-1}><span data-brand-name>{name}</span>{badge}</h1>
      {lead && <p className="brand-hero__lead">{lead}</p>}
      {current && <div className="brand-hero__about" aria-live="polite">
        <p className="brand-hero__kind">{current === items[0] && items.length > 1 && <span>สินค้าเด่น</span>}{current.kind}</p>
        <h2>{current.name}</h2>
        {!!current.facts.length && <dl>{current.facts.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
        {!!current.points.length && <ul className="brand-dots">{current.points.map((point) => <li key={point}><LinkedText text={point} /></li>)}</ul>}
        {current.price && <p className="brand-hero__price"><b>{current.price.now}</b>{current.price.usual && <s><span className="sr-only">ราคาปกติ </span>{current.price.usual}</s>}</p>}
        {(current.proof || current.link) && <p className="brand-hero__proof">{current.proof} {current.link && <a href={current.link} target="_blank" rel="noreferrer noopener">{current.linkLabel}</a>}</p>}
      </div>}
      {children && <div className="brand-hero__actions">{children}</div>}
    </div>
    <div className="brand-hero__show">
      <div className="brand-hero__view">{staged ? <p className="brand-hero__tip" data-staged>{current && !current.model ? 'หุ่นจำลอง ไม่ใช่สินค้าจริง · ' : ''}ลากเพื่อหมุนดู</p> : current?.image && current.image !== broken
        ? <img src={current.image} alt={current.name} referrerPolicy="no-referrer" onError={() => setBroken(current.image)} /> : <ProductViewer model={current?.model ?? standIn} name={current?.model ? current.name : name} />}</div>
      {items.length > 1 && <div className="brand-hero__picks" role="group" aria-label={`เลือกสินค้าของ ${name}`}>{items.map((item) =>
        <button key={item.key} type="button" aria-pressed={item === current} onClick={() => onPick(item.key)}><Shot item={item} shots={shots} /><span>{item.name}</span></button>)}</div>}
    </div>
  </div></section>;
}
