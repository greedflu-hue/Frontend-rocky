import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { homeInsightStatus } from '../brand-summary/homeInsightStatus';
import { statusTone, type SortState } from './homeTable';

export const reducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Animates a number from its previous value; jumps straight there when motion is reduced. */
export function useCountUp(target: number, duration = 900): number {
  const [shown, setShown] = useState(reducedMotion() ? target : 0);
  const current = useRef(shown);
  useEffect(() => {
    if (reducedMotion()) { current.current = target; setShown(target); return; }
    let frame = 0;
    const start = performance.now();
    const from = current.current;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      current.current = from + (target - from) * eased;
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return shown;
}

export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const shown = useCountUp(value);
  return <span className="lux-num" aria-label={format(value)}><span aria-hidden="true">{format(shown)}</span></span>;
}

export function Ticker({ items, live }: { items: { label: string; value: number; format: (value: number) => string }[]; live: boolean }) {
  // A soft glow follows the pointer across the stat cards.
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
  };
  return <div className="lux-ticker" role="group" aria-label="ภาพรวมข้อมูลหน้าแรก">
    {items.map((item) => <div key={item.label} className="lux-ticker__item" onPointerMove={follow}>
      <CountUp value={item.value} format={item.format} />
      <span className="lux-ticker__label">{item.label}</span>
    </div>)}
    {live && <div className="lux-ticker__item lux-ticker__live" role="status">
      <span className="lux-dot" aria-hidden="true" />
      <span className="lux-ticker__label">กำลังสรุปบางแบรนด์ · อัปเดตอัตโนมัติ</span>
    </div>}
  </div>;
}

export function StatusPill({ status }: { status: string }) {
  return <span className="lux-pill" data-tone={statusTone(status)}>
    <span className="lux-dot" aria-hidden="true" />{homeInsightStatus(status)}
  </span>;
}

export function DataBar({ share, label, tone = 'wine' }: { share: number; label?: string; tone?: 'wine' | 'gold' }) {
  return <span className="lux-bar" data-tone={tone} aria-hidden={label ? undefined : true}
    role={label ? 'img' : undefined} aria-label={label}>
    <span style={{ width: `${share}%` }} />
  </span>;
}

export function SortHeader<K extends string>({ label, column, sort, onSort, align, hint }: {
  label: string; column: K; sort: SortState<K>; onSort: (key: K) => void; align?: 'end'; hint?: string;
}) {
  const active = sort?.key === column;
  const Icon = !active ? ArrowUpDown : sort.direction === 'desc' ? ArrowDown : ArrowUp;
  return <th scope="col" data-align={align} aria-sort={active ? (sort.direction === 'desc' ? 'descending' : 'ascending') : 'none'}>
    <button type="button" className="lux-sort" data-active={active} onClick={() => onSort(column)}
      title={hint ?? `เรียงตาม${label}`}>
      {label}<Icon size={13} aria-hidden="true" />
    </button>
  </th>;
}

/** Sliding detail panel under a table row. Content stays mounted while it slides closed,
 *  then unmounts; after opening it nudges itself into view if it landed below the fold. */
export function DetailRow({ id, open, colSpan, flipKey, children }: {
  id: string; open: boolean; colSpan: number; flipKey: string; children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) setMounted(true);
    else if (reducedMotion()) setMounted(false);
  }, [open]);
  return <tr className="lux-detail" data-open={open} data-flip={flipKey} aria-hidden={!open}>
    <td colSpan={colSpan}>
      <div className="lux-detail__slide" onTransitionEnd={(event) => {
        if (event.target !== event.currentTarget || event.propertyName !== 'grid-template-rows') return;
        if (!open) setMounted(false);
        else inner.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }}>
        <div ref={inner} id={id} className="lux-detail__inner" inert={!open}>{(open || mounted) && children}</div>
      </div>
    </td>
  </tr>;
}

/** FLIP animation for table rows marked with data-flip: rows glide to their new place when the
 *  order changes (sort, filter) and new rows fade in, staggered on first load. */
export function useFlipRows(signature: string) {
  const body = useRef<HTMLTableSectionElement>(null);
  const before = useRef<Map<string, number> | null>(null);
  const lastSignature = useRef<string | null>(null);
  // Measure the old layout during render, before React commits the new order.
  if (signature !== lastSignature.current) {
    const rows = body.current?.querySelectorAll<HTMLElement>('[data-flip]');
    before.current = rows ? new Map([...rows].map((row) => [row.dataset.flip!, row.offsetTop])) : new Map();
    lastSignature.current = signature;
  }
  useLayoutEffect(() => {
    const previous = before.current;
    before.current = null;
    if (!previous || !body.current || reducedMotion()) return;
    const ease = 'cubic-bezier(.2, .7, .2, 1)';
    const firstLoad = previous.size === 0;
    let fresh = 0;
    body.current.querySelectorAll<HTMLElement>('[data-flip]').forEach((row) => {
      const old = previous.get(row.dataset.flip!);
      if (old === undefined) {
        if (row.classList.contains('lux-detail')) return;
        row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, easing: ease, delay: Math.min(fresh++, 12) * (firstLoad ? 45 : 20), fill: 'backwards' });
      } else if (old !== row.offsetTop) {
        row.animate([{ transform: `translateY(${old - row.offsetTop}px)` }, { transform: 'none' }],
          { duration: 480, easing: ease });
      }
    });
  }, [signature]);
  return body;
}

/** Two-or-more option switch with a pill that slides to the chosen option. */
export function Segmented<V extends string>({ options, value, onChange, label }: {
  options: { value: V; label: string }[]; value: V; onChange: (value: V) => void; label: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; width: number }>();
  const labels = options.map((option) => option.label).join('|');
  useLayoutEffect(() => {
    const measure = () => {
      const button = group.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (button) setThumb({ x: button.offsetLeft, width: button.offsetWidth });
    };
    measure();
    // A group inside a closed dialog has no size until it opens; this also covers resizes and late fonts.
    const observer = new ResizeObserver(measure);
    if (group.current) observer.observe(group.current);
    return () => observer.disconnect();
  }, [value, labels]);
  return <div ref={group} className="lux-segment" role="group" aria-label={label}>
    {thumb && <span className="lux-segment__thumb" aria-hidden="true"
      style={{ width: thumb.width, transform: `translateX(${thumb.x}px)` }} />}
    {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value}
      onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function SkeletonRows({ rows, columns }: { rows: number; columns: number }) {
  return <>{Array.from({ length: rows }, (_, row) => <tr key={row} className="lux-skeleton" aria-hidden="true">
    {Array.from({ length: columns }, (_, column) => <td key={column}><span style={{ width: `${55 + ((row * 7 + column * 13) % 40)}%` }} /></td>)}
  </tr>)}</>;
}

export function SectionHead({ number, kicker, title, id, children, aside }: {
  number: string; kicker: string; title: string; id: string; children?: ReactNode; aside?: ReactNode;
}) {
  return <div className="lux-section-head">
    <span className="lux-section-head__num" aria-hidden="true">{number}</span>
    <div className="lux-section-head__copy">
      <span className="lux-kicker">{kicker}</span>
      <h2 id={id}>{title}</h2>
      {children && <p>{children}</p>}
    </div>
    {aside && <div className="lux-section-head__aside">{aside}</div>}
  </div>;
}
