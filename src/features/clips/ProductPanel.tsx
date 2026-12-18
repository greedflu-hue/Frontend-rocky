import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { Observation, Product } from '../../api';
import { amount, price } from '../../lib/clipMetrics';
import { formatDate } from '../../lib/presentation';
import { panelStyles, textLinkStyles } from '../../components/uiStyles';

const figureLabels: [keyof Product, string][] = [
  ['price', 'ราคา'], ['commission', 'ค่าคอมมิชชั่น'], ['rating', 'คะแนนสินค้า'], ['shipping', 'ค่าจัดส่ง'],
];

/** The product sold in the clip, from the newest run that read it. */
/** Puts the open card under or above the product box, or beside it when it is too tall; phones keep it centred. */
function placeBeside(card: HTMLElement) {
  card.style.margin = card.style.inset = card.style.width = '';
  if (window.innerWidth < 640) return;
  const gap = 6, edge = 8;
  const box = card.parentElement!.getBoundingClientRect();
  let left = box.left;
  let top = box.bottom + gap;
  if (top + card.offsetHeight > window.innerHeight - edge) {
    top = box.top - gap - card.offsetHeight;
    if (top < edge) {
      // Neither fits: take the roomier side, narrowed to it, so the box being pointed at stays visible.
      const onLeft = box.left >= window.innerWidth - box.right;
      const room = (onLeft ? box.left : window.innerWidth - box.right) - gap - edge;
      if (room >= 280) card.style.width = `${Math.min(card.offsetWidth, room)}px`;
      left = onLeft ? box.left - gap - card.offsetWidth : box.right + gap;
      top = Math.min(box.top, window.innerHeight - card.offsetHeight - edge);
    }
  }
  Object.assign(card.style, {
    margin: '0', inset: 'auto',
    left: `${Math.max(edge, Math.min(left, window.innerWidth - card.offsetWidth - edge))}px`,
    top: `${Math.max(edge, top)}px`,
  });
}

export function ProductPanel({ observations }: { observations: Observation[] }) {
  const popover = useId();
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function show(open: boolean) {
    window.clearTimeout(timer.current);
    card.current?.togglePopover(open);
    if (open && card.current) placeBeside(card.current);
  }
  // A short wait both ways, so passing over the box does nothing and the pointer can travel into the card.
  function hover(event: { pointerType: string }, open: boolean) {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => show(open), open ? 300 : 200);
  }
  const product = observations.find((item) => item.product)?.product;
  if (!product) return null;
  const figures = figureLabels.filter(([key]) => product[key]);
  const metrics = Object.entries(product.metrics);
  const attributes = Object.entries(product.attributes);
  return <section className={`${panelStyles} flex items-start gap-3 p-[16px]`} aria-labelledby="product-title"
    onPointerEnter={(event) => hover(event, true)} onPointerLeave={(event) => hover(event, false)}>
    {product.image_url && <img className="size-20 shrink-0 rounded-lg border border-line object-cover" src={product.image_url}
      alt="" loading="lazy" referrerPolicy="no-referrer" />}
    <div className="grid min-w-0 justify-items-start gap-1">
      <h2 id="product-title" className="text-[1.15rem] font-semibold">สินค้าในคลิป</h2>
      <p className="line-clamp-2 font-semibold leading-[1.7]" title={product.name}>{product.name}</p>
      {product.price && <p className="text-sm text-muted">{price(product.price)}</p>}
      {product.run_date && <p className="text-sm text-muted">ข้อมูลจากรอบ {formatDate(product.run_date)} · รอบล่าสุดไม่มีข้อมูลสินค้า</p>}
      <button type="button" className={`${textLinkStyles} text-sm`} onClick={() => show(true)}>ดูรายละเอียดสินค้า</button>
    </div>
    {/* No display class on the popover itself: it would show while closed. */}
    <div ref={card} id={popover} popover="auto" aria-label="รายละเอียดสินค้า"
      className="m-auto max-h-[min(640px,calc(100dvh-48px))] w-[min(520px,calc(100vw-32px))] overflow-y-auto rounded-2xl border border-line bg-white p-5 text-left shadow-xl backdrop:bg-black/40">
      <div className="grid gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <p className="font-semibold">{product.name}</p>
            {product.category && <p className="text-sm text-muted">{product.category}</p>}
            <a className={`${textLinkStyles} text-sm`} href={product.url} target="_blank" rel="noreferrer">
              เปิดใน Kalodata <ArrowUpRight size={14} /></a>
          </div>
          <button type="button" className="grid size-9 shrink-0 place-items-center rounded-lg border border-line"
            popoverTarget={popover} popoverTargetAction="hide" aria-label="ปิด"><X size={18} /></button>
        </div>
        {figures.length > 0 && <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
          {figures.map(([key, label]) => <div key={key} className="flex justify-between gap-2">
            <dt className="text-muted">{label}</dt><dd className="font-semibold">{amount(String(product[key]))}</dd></div>)}
        </dl>}
        {metrics.length > 0 && <div className="grid gap-1.5">
          <h3 className="text-sm font-semibold">ยอดขายของสินค้า{product.date_label && ` · ${product.date_label}`}</h3>
          <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
            {metrics.map(([key, metric]) => <div key={metric.label} className="flex justify-between gap-2">
              <dt className="text-muted">{metric.label}</dt><dd className="font-semibold">{amount(metric.value, key === 'units_sold' ? 'ชิ้น' : '')}</dd></div>)}
          </dl>
          <p className="text-xs text-muted">ยอดรวมของสินค้าจากทุกคลิปและไลฟ์ ไม่ใช่ยอดของคลิปนี้</p>
        </div>}
        {product.selling_points.length > 0 && <div className="grid gap-1.5">
          <h3 className="text-sm font-semibold">จุดขาย</h3>
          <ul className="flex flex-wrap gap-1.5">
            {product.selling_points.map((point) => <li key={point}
              className="rounded-full border border-line px-3 py-1 text-sm">{point}</li>)}
          </ul>
        </div>}
        {attributes.length > 0 && <details className="text-sm">
          <summary className="cursor-pointer font-semibold">คุณสมบัติสินค้า ({attributes.length})</summary>
          <dl className="mt-2 grid gap-1.5">
            {attributes.map(([name, value]) => <div key={name} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
              <dt className="text-muted">{name}</dt><dd>{value}</dd></div>)}
          </dl>
        </details>}
      </div>
    </div>
  </section>;
}
