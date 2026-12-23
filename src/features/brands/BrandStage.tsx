import { ArrowRight } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { brandModels, towerModel } from '../sugar/brandModels';
import { useStage } from '../sugar/useStage';
import { BrandScenes } from './BrandScene';
import { isOwnBrand, lines, namedLine, ownFirst, type BrandProfile } from './brands';
import { brandIdentity } from './identity';
import '../../styles/sugar.css';
import '../../styles/brand-page.css';

const plainTints = ['#f8d5d3', '#ddcff3', '#c7e4f5', '#d9ebc3', '#fdeaa0'];
export const brandTint = (brand: BrandProfile) => brandModels(brand.name)[0]?.tint ?? plainTints[brand.id % plainTints.length];
export const heroModel = (brand: BrandProfile) => towerModel(brand.name, brand.id);

/** Our own shop stands in the middle of the shelf. */
function shelfOrder(brands: BrandProfile[]) {
  const [first, ...rest] = ownFirst(brands), half = Math.floor(rest.length / 2);
  return [...rest.slice(0, half), first, ...rest.slice(half)];
}

/** Every brand's lead product on one 3D shelf. Opening a brand flies its product into `children`, the brand's page top, and leaving flies it back. */
export function BrandStage({ brands, open, model, tint, action, onOpen, flat, children }: {
  brands: BrandProfile[]; open?: BrandProfile; model?: string; tint?: string; action?: ReactNode; onOpen: (id: number) => void;
  /** Shown instead of the shelf when the browser cannot draw 3D. */
  flat: ReactNode; children?: ReactNode;
}) {
  const order = shelfOrder(brands);
  const [selected, setSelected] = useState(() => open?.id ?? ownFirst(brands)[0].id);
  const chosen = open ?? brands.find((brand) => brand.id === selected) ?? order[0];
  const root = useRef<HTMLElement>(null);
  const labels = useRef(new Map<number, HTMLElement>());
  const shownModel = model ?? heroModel(chosen);
  const { host, controls, state } = useStage('roster', () => ({
    brands: order.map((brand) => ({ id: brand.id, model: heroModel(brand), block: brandIdentity(brand.name)?.block, shelf: brandIdentity(brand.name)?.shelf })), selected: chosen.id, open: open?.id, model: shownModel,
    slot: () => root.current?.querySelector(':scope > .brand-hero .brand-hero__view') ?? null, onSelect: setSelected, onOpen,
    onFrame: (list) => list.forEach(({ id, at }) => { const label = labels.current.get(id); if (label) label.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; }),
  }), order.map((brand) => `${brand.id}:${brand.name}`).join('|'));

  // Opening and closing change the page in one step, so the name's old place is read while the old page is still there.
  const last = useRef({ id: open?.id, page: children });
  const place = useRef<DOMRect>(undefined);
  if (last.current.id !== open?.id) place.current ??= root.current?.querySelector('[data-brand-name]:not([hidden] *)')?.getBoundingClientRect();
  const [leaving, setLeaving] = useState<ReactNode>();
  useLayoutEffect(() => {
    controls.current?.open(open?.id, shownModel);
    const before = last.current, was = place.current, stage = root.current;
    last.current = { id: open?.id, page: children };
    place.current = undefined;
    if (before.id === open?.id || !stage) return;
    if (open) setSelected(open.id);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (window.scrollY) window.scrollTo({ top: 0, behavior: calm || window.scrollY > stage.offsetHeight ? 'instant' : 'smooth' });
    (open ? stage.querySelector<HTMLElement>(':scope > .brand-hero h1') : labels.current.get(chosen.id))?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (calm) return;
    const timing = { duration: 950, easing: 'cubic-bezier(.65, 0, .25, 1)' };
    const name = stage.querySelector(open ? ':scope > .brand-hero [data-brand-name]' : '.brand-select [data-brand-name]'), now = name?.getBoundingClientRect();
    if (was?.width && now?.width) name!.animate([{ transform: `translate(${was.left - now.left}px,${was.top - now.top}px) scale(${was.width / now.width})` }, { transform: 'none' }], timing);
    if (open) host.current?.animate([{ zIndex: 3 }, { zIndex: 3 }], timing); // the product passes in front of the words
    if (!open) setLeaving(before.page);
  }, [open?.id, shownModel]);
  useEffect(() => { last.current.page = children; });
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(undefined), 320);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  useEffect(() => { controls.current?.select(chosen.id); if (state === 'ready') controls.current?.open(open?.id, shownModel); }, [chosen.id, state]);

  const look = brandIdentity(chosen.name);
  const ranges = isOwnBrand(chosen) ? [] : lines(chosen.data.highlights ?? '').map((line) => namedLine(line).name).filter(Boolean).slice(0, 5);
  if (state === 'failed') return <>{open ? <div style={{ backgroundColor: tint }}>{children}</div> : flat}</>;
  const step = (move: number) => labels.current.get(order[order.indexOf(chosen) + move]?.id)?.focus({ preventScroll: true });
  return <section ref={root} className="brand-stage" data-open={!!open} data-state={state} data-brand={look?.key} data-dark={look?.dark}
    style={{ backgroundColor: look?.background ?? tint ?? brandTint(chosen), '--base': look?.background, '--tint': tint ?? 'transparent', '--accent': look?.accent } as CSSProperties} aria-label={open ? open.name : 'เลือกแบรนด์'}>
    <BrandScenes keys={order.map((brand) => brandIdentity(brand.name)?.key).join(' ')} chosen={look?.key} />
    <div ref={host} className="sugar-stage" />
    <div className="brand-select" inert={!!open}>
      <header className="home-wrap"><div><h1>Our Brand</h1><p>เลือกแบรนด์เพื่อดูสินค้าและข้อมูลก่อนเขียนคอนเทนต์</p></div>{action}</header>
      <p key={`name-${chosen.id}`} className="brand-select__name" style={{ '--letters': chosen.name.length } as CSSProperties} aria-hidden="true"><span data-brand-name>{chosen.name}</span></p>
      <ul onKeyDown={(event) => { if (event.key === 'ArrowRight') step(1); if (event.key === 'ArrowLeft') step(-1); }}>{order.map((brand) => <li key={brand.id}>
        <Link to={`/brands?id=${brand.id}`} aria-current={brand === chosen || undefined} onFocus={() => setSelected(brand.id)}
          ref={(element) => { if (element) labels.current.set(brand.id, element); else labels.current.delete(brand.id); }}>{brand.name}</Link></li>)}</ul>
      <div key={`info-${chosen.id}`} className="brand-select__info"><div>{look && <b className="brand-select__motto">{look.motto}</b>}<p>{isOwnBrand(chosen) && <b>ร้านของเรา · </b>}{chosen.data.about || 'ยังไม่มีคำอธิบาย'}</p>
        {!isOwnBrand(chosen) && <small>{chosen.products.length ? `สินค้า ${chosen.products.length} รายการ` : 'ยังไม่มีรายการสินค้า'}</small>}</div>
        {!!ranges.length && <dl><dt>ไลน์เด่น</dt>{ranges.map((range) => <dd key={range}>{range}</dd>)}</dl>}
        <Link className="btn btn--primary" to={`/brands?id=${chosen.id}`}>ดูแบรนด์นี้<ArrowRight size={16} aria-hidden="true" /></Link></div>
    </div>
    {children}
    {leaving && !open && <div className="brand-stage__leaving" inert>{leaving}</div>}
  </section>;
}
