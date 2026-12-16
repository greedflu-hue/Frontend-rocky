import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { glide, reducedMotion } from '../../lib/motion';
import { Select } from '../../components/Select';
import { homeInsightStatus } from '../brand-summary/homeInsightStatus';
import { statusTone, type SortState } from './homeTable';

export function Ticker({ items, live }: { items: { label: string; value: number; format: (value: number) => string }[]; live: boolean }) {
  return <div className="lux-ticker" role="group" aria-label="ภาพรวมข้อมูลหน้าแรก">
    {items.map((item) => <div key={item.label} className="lux-ticker__item">
      <span className="lux-num">{item.format(item.value)}</span>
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

/** Grey, except the largest value in its column, which gets the brand red. */
export function DataBar({ share, label }: { share: number; label?: string }) {
  return <span className="lux-bar" data-top={share === 100} aria-hidden={label ? undefined : true}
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

/** On phones the table header is hidden and this one menu does the sorting. */
export function SortSelect<K extends string>({ columns, sort, onChange }: {
  columns: { key: K; label: string; first?: 'asc' | 'desc' }[]; sort: SortState<K>; onChange: (sort: SortState<K>) => void;
}) {
  return <div className="lux-sort-menu">
    <Select aria-label="เรียงตาม" value={sort?.key ?? ''} onChange={(event) => {
      const column = columns.find((option) => option.key === event.target.value);
      onChange(column ? { key: column.key, direction: column.first ?? 'desc' } : null);
    }}>
      <option value="">เรียงตาม: ลำดับเดิม</option>
      {columns.map((option) => <option key={option.key} value={option.key}>{`เรียงตาม: ${option.label}`}</option>)}
    </Select>
    {sort && <button type="button" className="lux-icon-btn" aria-label="สลับมากไปน้อยหรือน้อยไปมาก"
      onClick={() => onChange({ key: sort.key, direction: sort.direction === 'desc' ? 'asc' : 'desc' })}>
      {sort.direction === 'desc' ? <ArrowDown size={16} aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}
    </button>}
  </div>;
}

/** Detail panel under a table row. The rows below glide out of its way (useFlipRows);
 *  after opening it nudges itself into view if it landed below the fold. */
export function DetailRow({ id, open, colSpan, flipKey, children }: {
  id: string; open: boolean; colSpan: number; flipKey: string; children: ReactNode;
}) {
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) inner.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [open]);
  return <tr className="lux-detail" data-open={open} data-flip={flipKey} aria-hidden={!open}>
    <td colSpan={colSpan}>
      <div ref={inner} id={id}>{open && children}</div>
    </td>
  </tr>;
}

/** FLIP animation for table rows marked with data-flip: rows glide to their new place when the
 *  order changes (sort, filter) or a detail opens, and new rows fade in. The first load has no row animation. */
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
    if (previous.size === 0) return;
    let fresh = 0;
    body.current.querySelectorAll<HTMLElement>('[data-flip]').forEach((row) => {
      const old = previous.get(row.dataset.flip!);
      if (old === undefined) {
        if (row.classList.contains('lux-detail')) return;
        row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, easing: ease, delay: Math.min(fresh++, 12) * 20, fill: 'backwards' });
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
  const thumb = useRef<HTMLSpanElement>(null);
  const labels = options.map((option) => option.label).join('|');
  useLayoutEffect(() => {
    const measure = () => {
      const button = group.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (button && thumb.current) glide(thumb.current, button);
    };
    measure();
    // A group inside a closed dialog has no size until it opens; this also covers resizes and late fonts.
    const observer = new ResizeObserver(measure);
    if (group.current) observer.observe(group.current);
    return () => observer.disconnect();
  }, [value, labels]);
  return <div ref={group} className="lux-segment" role="group" aria-label={label}>
    <span ref={thumb} className="lux-segment__thumb" aria-hidden="true" />
    {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value}
      onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function SkeletonRows({ rows, columns }: { rows: number; columns: number }) {
  return <>{Array.from({ length: rows }, (_, row) => <tr key={row} className="lux-skeleton" aria-hidden="true">
    {Array.from({ length: columns }, (_, column) => <td key={column}><span style={{ width: `${55 + ((row * 7 + column * 13) % 40)}%` }} /></td>)}
  </tr>)}</>;
}

export function SectionHead({ title, id, children, aside }: {
  title: string; id: string; children?: ReactNode; aside?: ReactNode;
}) {
  return <div className="lux-section-head">
    <div className="lux-section-head__copy">
      <h2 id={id}>{title}</h2>
      {children && <p>{children}</p>}
    </div>
    {aside && <div className="lux-section-head__aside">{aside}</div>}
  </div>;
}
