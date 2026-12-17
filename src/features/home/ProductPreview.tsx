import { ExternalLink, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { amount, price } from '../../lib/clipMetrics';
import type { BrandProduct } from './BrandTable';

/** Compact list of the products a brand's clips sell; each one opens a preview with its full details. */
export function ProductList({ products }: { products: BrandProduct[] }) {
  const [open, setOpen] = useState<BrandProduct | null>(null);
  return <>
    <ul className="lux-product-list">{products.slice(0, 3).map((product) => <li key={product.id}>
      <button type="button" onClick={() => setOpen(product)} aria-haspopup="dialog">
        {product.image_url ? <img src={product.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="lux-product-thumb" />}
        <span><b title={product.name}>{product.name}</b>
          <small>{product.price && price(product.price)}{product.revenue_label && ` · รายได้ ${amount(product.revenue_label)}`}</small></span>
      </button>
    </li>)}</ul>
    <ProductPreview product={open} onClose={() => setOpen(null)} />
  </>;
}

function ProductPreview({ product, onClose }: { product: BrandProduct | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(product);
  if (product && product !== shown) setShown(product);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (product && !element.open) element.showModal();
    if (!product && element.open) element.close();
  }, [product]);

  const item = product ?? shown;
  const figures = item ? [
    ['รายได้', item.revenue_label && amount(item.revenue_label)], ['ยอดขาย', item.units_label && amount(item.units_label, 'ชิ้น')],
    ['จากวิดีโอ', item.video_share != null ? `${item.video_share}%` : ''],
    ['คอนเวอร์ชัน', item.creator_conversion != null ? `${item.creator_conversion.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%` : ''],
  ].filter(([, value]) => value) : [];
  const facts = item ? [['ราคา', item.price && price(item.price)], ['ราคาเฉลี่ย', item.avg_price_label && price(item.avg_price_label)], ['คะแนน', item.rating], ['ค่าคอมมิชชัน', item.commission]]
    .filter(([, value]) => value) : [];

  return <dialog ref={dialog} className="lux-product-dialog" aria-label={item?.name ?? 'สินค้า'}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    {item && <div className="lux-product-dialog__body">
      <button type="button" className="lux-product-dialog__close" aria-label="ปิด" onClick={onClose}><X size={18} /></button>
      <header>
        {item.image_url && <img src={item.image_url} alt="" referrerPolicy="no-referrer" />}
        <div>
          <span className="lux-product-dialog__cat">{item.category} · ใช้ใน {item.clip_count} คลิป</span>
          <h4>{item.name}</h4>
          {facts.length > 0 && <p className="lux-product-dialog__facts">{facts.map(([label, value]) => <span key={label}>{label} <b>{value}</b></span>)}</p>}
        </div>
      </header>
      {figures.length > 0 && <section>
        <h5>ยอดของสินค้าทุกช่องทาง <small>{item.date_label}</small></h5>
        <dl className="lux-product-dialog__figures">{figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </section>}
      {item.selling_points.length > 0 && <section>
        <h5>จุดขายของสินค้า</h5>
        <ul className="lux-product-dialog__chips">{item.selling_points.map((point) => <li key={point}>{point}</li>)}</ul>
      </section>}
      {Object.keys(item.attributes ?? {}).length > 0 && <section>
        <h5>คุณสมบัติ</h5>
        <dl className="lux-product-dialog__attrs">{Object.entries(item.attributes).map(([key, value]) =>
          <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>
      </section>}
      <a className="lux-product-dialog__link" href={item.url} target="_blank" rel="noreferrer">ดูใน Kalodata <ExternalLink size={14} /></a>
    </div>}
  </dialog>;
}
