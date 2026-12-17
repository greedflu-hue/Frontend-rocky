import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { formatDate } from '../../lib/presentation';
import { changeText, colors, metrics, number, postTitle, valueText } from './tracking';
import type { Alignment, Metric, TrackedPost } from './tracking';

const HEIGHT = 260, LEFT = 72, RIGHT = 16;
/** Dots closer together than this hide the line, so then only the last one is drawn. */
const DOT_GAP = 14;
/** Figures come every 30 minutes; a longer silence is drawn as a break, not as a straight line across it. */
const MAX_SILENCE = 2 * 3600000;

export function GrowthChart({ posts, metric, alignment, postColors }: {
  posts: TrackedPost[]; metric: Metric; alignment: Alignment; postColors: Map<number, string>;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const tooltipId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  // Drawn at the real width, so the axis text stays readable on a phone.
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    size.observe(box.current!);
    return () => size.disconnect();
  }, []);
  const series = posts.map((item) => ({
    item, color: postColors.get(item.id) ?? colors[0],
    points: item.snapshots.map((snapshot, index) => ({
      key: `${item.id}-${snapshot.checked_at}-${index}`,
      x: alignment === 'age'
        ? item.published_at ? (Date.parse(snapshot.checked_at) - Date.parse(item.published_at)) / 3600000 : null
        : Date.parse(snapshot.checked_at),
      y: snapshot[metric],
      snapshot, item, previous: item.snapshots[index - 1]?.[metric],
    })),
  }));
  const all = series.flatMap(({ points }) => points.filter(
    (p): p is typeof p & { x: number; y: number } => p.x != null && p.x >= 0 && p.y != null,
  ));
  if (!all.length) return <div ref={box} className="track-chart grid min-h-[250px] place-items-center text-center">
    <div className="p-6"><ChartNoAxesCombined aria-hidden="true" className="mx-auto h-7 w-7" />
      <p className="mt-2 text-sm font-semibold">ยังไม่มีข้อมูลสำหรับกราฟ</p>
      <p className="mt-1 text-xs text-muted">{posts.length === 1 ? 'ยังเก็บยอดของคลิปนี้ไม่ได้' : 'เลือกคลิปที่มียอดแล้ว'}{alignment === 'age' && ' และทราบเวลาโพสต์'}</p></div>
  </div>;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys, 1);
  const x = (n: number) => minX === maxX ? width / 2 : LEFT + (n - minX) / (maxX - minX) * (width - LEFT - RIGHT);
  const y = (n: number) => 220 - (n / maxY) * 190;
  const axis = (n: number) => alignment === 'age' ? `${number.format(Math.round(n * 10) / 10)} ชม.` : formatDate(new Date(n).toISOString());
  const active = all.find((point) => point.key === (hovered ?? focused));
  const activeDelta = active?.y != null && active.previous != null ? active.y - active.previous : null;
  const metricLabel = metrics.find((m) => m.key === metric)?.label ?? '';
  // One Tab stop for the whole chart; the arrow keys walk the points.
  const tabStop = focused && all.some((point) => point.key === focused) ? focused : all[all.length - 1].key;
  const step = (event: KeyboardEvent<SVGSVGElement>) => {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    setHovered(null);
    const points = [...event.currentTarget.querySelectorAll<SVGGElement>('[role="button"]')];
    points[points.findIndex((point) => point === document.activeElement) + move]?.focus();
  };
  return <div ref={box} className="track-chart relative py-4">
    <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="group" aria-label="กราฟยอดที่เก็บจริงตามเวลา ใช้ปุ่มลูกศรซ้ายขวาเพื่อดูแต่ละจุด" className="block h-auto w-full" onKeyDown={step}>
      {[0, 0.5, 1].map((fraction) => <g key={fraction}>
        <line className="track-chart__grid" x1={LEFT} x2={width - RIGHT} y1={y(maxY * fraction)} y2={y(maxY * fraction)} stroke="currentColor" />
        <text x={LEFT - 8} y={y(maxY * fraction) + 4} textAnchor="end" fontSize="12" fill="currentColor">{number.format(Math.round(maxY * fraction))}</text>
      </g>)}
      {series.map(({ item, points, color }) => {
        const segments: (typeof points[number] & { x: number; y: number })[][] = [];
        points.forEach((point) => {
          if (point.x == null || point.x < 0 || point.y == null) { segments.push([]); return; }
          const before = segments.at(-1)?.at(-1);
          if (!segments.length || (before && Date.parse(point.snapshot.checked_at) - Date.parse(before.snapshot.checked_at) > MAX_SILENCE)) segments.push([]);
          segments[segments.length - 1].push({ ...point, x: point.x, y: point.y });
        });
        const drawn = segments.flat();
        const roomy = drawn.length < 2 || (x(drawn[drawn.length - 1].x) - x(drawn[0].x)) / (drawn.length - 1) >= DOT_GAP;
        return <g key={item.id}>{segments.map((segment, i) => <g key={i}>
          {segment.length > 1 && <polyline fill="none" stroke={color} strokeWidth="2.5" points={segment.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} />}
          {segment.map((p) => <g key={p.key} role="button" tabIndex={p.key === tabStop ? 0 : -1}
            aria-label={`${postTitle(item)} · ${formatDate(p.snapshot.checked_at)} · ${metricLabel} ${valueText(p.y)}`}
            aria-describedby={active?.key === p.key ? tooltipId : undefined}
            onFocus={() => setFocused(p.key)} onBlur={() => setFocused(null)}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(p.key); }}
            onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovered(null); }}
            onClick={() => setFocused(p.key)} className="cursor-pointer outline-none">
            <circle cx={x(p.x)} cy={y(p.y)} r="14" fill="transparent" />
            {(roomy || active?.key === p.key || segment.length === 1
              || p.key === drawn[drawn.length - 1].key) && <circle cx={x(p.x)} cy={y(p.y)} r={active?.key === p.key ? 6 : 4} fill={color} stroke={active?.key === p.key ? 'var(--ink)' : color} strokeWidth="2" />}
          </g>)}
        </g>)}</g>;
      })}
      <text x={width < 320 ? 8 : LEFT} y="246" fontSize="12" fill="currentColor">{axis(minX)}</text>
      {maxX !== minX && <text x={width - RIGHT} y="246" textAnchor="end" fontSize="12" fill="currentColor">{axis(maxX)}</text>}
    </svg>
    {active?.x != null && active.y != null && <div id={tooltipId} role="tooltip"
      className="track-chart__tooltip pointer-events-none absolute z-10 w-56 p-3 text-xs"
      style={{ left: `clamp(112px, ${x(active.x) / width * 100}%, calc(100% - 112px))`, top: `${Math.min(y(active.y) / HEIGHT * 100 + 12, 72)}%`, transform: 'translateX(-50%)' }}>
      {posts.length > 1 && <p className="mb-1 truncate font-semibold">{postTitle(active.item)}</p>}
      <p className="text-muted">{formatDate(active.snapshot.checked_at)}</p>
      <p className="mt-1 text-sm font-semibold">{valueText(active.y)} {metricLabel}</p>
      <p className="mt-1 text-muted">จากรอบก่อน: {changeText(activeDelta)}</p>
      <p className="mt-2 leading-5 text-muted">{metrics.map((m) => `${m.label} ${valueText(active.snapshot[m.key])}`).join(' · ')}</p>
    </div>}
  </div>;
}

export function MetricPicker({ metric, onChange, name }: { metric: Metric; onChange: (metric: Metric) => void; name: string }) {
  return <fieldset><legend className="sr-only">ตัวชี้วัด</legend><div className="flex flex-wrap gap-1">
    {metrics.map((item) => <label key={item.key} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline-2 ${metric === item.key ? 'bg-primary text-paper' : 'bg-canvas text-muted'}`}>
      <input type="radio" name={name} checked={metric === item.key} onChange={() => onChange(item.key)} className="sr-only" />{item.label}</label>)}
  </div></fieldset>;
}
