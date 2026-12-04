import { useId, useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { formatDate } from '../../lib/presentation';
import { changeText, colors, metrics, number, postTitle, valueText } from './tracking';
import type { Alignment, Metric, TrackedPost } from './tracking';

export function GrowthChart({ posts, metric, alignment, postColors }: {
  posts: TrackedPost[]; metric: Metric; alignment: Alignment; postColors: Map<number, string>;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const tooltipId = useId();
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
  if (!all.length) return <div className="grid min-h-[250px] place-items-center rounded-xl border border-dashed border-rail-border bg-rail p-6 text-center text-rail-ink">
    <div><ChartNoAxesCombined aria-hidden="true" className="mx-auto h-7 w-7 text-sky-accent" />
      <p className="mt-2 text-sm font-bold">ยังไม่มีข้อมูลสำหรับกราฟ</p>
      <p className="mt-1 text-xs text-rail-muted">เลือกโพสต์ที่ดึงยอดสำเร็จ {alignment === 'age' && 'และมีเวลาเผยแพร่'}</p></div>
  </div>;
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys, 1);
  const x = (n: number) => minX === maxX ? 360 : 78 + (n - minX) / (maxX - minX) * 570;
  const y = (n: number) => 210 - (n / maxY) * 170;
  const axis = (n: number) => alignment === 'age' ? `${number.format(Math.round(n * 10) / 10)} ชม.` : formatDate(new Date(n).toISOString());
  const active = all.find((point) => point.key === (hovered ?? focused));
  const activeDelta = active?.y != null && active.previous != null ? active.y - active.previous : null;
  const metricLabel = metrics.find((m) => m.key === metric)?.label ?? '';
  return <div className="relative rounded-xl border border-rail-border bg-rail px-2 py-4">
    <svg viewBox="0 0 720 245" role="group" aria-label="กราฟยอดที่เก็บจริงตามเวลา เลือกจุดเพื่อดูรายละเอียด" className="h-auto w-full">
      {[0, 0.5, 1].map((fraction) => <g key={fraction}>
        <line x1="78" x2="648" y1={y(maxY * fraction)} y2={y(maxY * fraction)} stroke="#36557e" />
        <text x="70" y={y(maxY * fraction) - 4} textAnchor="end" fontSize="11" fill="#c0d3eb">{number.format(Math.round(maxY * fraction))}</text>
      </g>)}
      {series.map(({ item, points, color }) => {
        const segments: (typeof points[number] & { x: number; y: number })[][] = [];
        points.forEach((point) => {
          if (point.x == null || point.x < 0 || point.y == null) { segments.push([]); return; }
          if (!segments.length) segments.push([]);
          segments[segments.length - 1].push({ ...point, x: point.x, y: point.y });
        });
        return <g key={item.id}>{segments.map((segment, i) => <g key={i}>
          {segment.length > 1 && <polyline fill="none" stroke={color} strokeWidth="2.5" points={segment.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} />}
          {segment.map((p) => <g key={p.key} role="button" tabIndex={0}
            aria-label={`${postTitle(item)} · ${formatDate(p.snapshot.checked_at)} · ${metricLabel} ${valueText(p.y)}`}
            aria-describedby={active?.key === p.key ? tooltipId : undefined}
            onFocus={() => setFocused(p.key)} onBlur={() => setFocused(null)}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(p.key); }}
            onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovered(null); }}
            onClick={() => setFocused(p.key)} className="cursor-pointer outline-none">
            <circle cx={x(p.x)} cy={y(p.y)} r="14" fill="transparent" />
            <circle cx={x(p.x)} cy={y(p.y)} r={active?.key === p.key ? 6 : 4} fill={color} stroke={active?.key === p.key ? '#fff' : color} strokeWidth="2" />
            <title>{postTitle(item)}: {valueText(p.y)} · {formatDate(p.snapshot.checked_at)}</title>
          </g>)}
        </g>)}</g>;
      })}
      <text x="78" y="235" fontSize="11" fill="#c0d3eb">{axis(minX)}</text>
      {maxX !== minX && <text x="648" y="235" textAnchor="end" fontSize="11" fill="#c0d3eb">{axis(maxX)}</text>}
    </svg>
    {active?.x != null && active.y != null && <div id={tooltipId} role="tooltip"
      className="pointer-events-none absolute z-10 w-56 rounded-xl border border-rail-border bg-rail p-3 text-xs text-rail-ink shadow-xl"
      style={{ left: `clamp(112px, ${x(active.x) / 720 * 100}%, calc(100% - 112px))`, top: `${Math.min(y(active.y) / 245 * 100 + 12, 72)}%`, transform: 'translateX(-50%)' }}>
      {posts.length > 1 && <p className="mb-1 truncate font-bold">{postTitle(active.item)}</p>}
      <p className="text-rail-muted">{formatDate(active.snapshot.checked_at)}</p>
      <p className="mt-1 text-sm font-extrabold">{valueText(active.y)} {metricLabel}</p>
      <p className="mt-1 text-rail-muted">จากรอบก่อน: {changeText(activeDelta)}</p>
      <p className="mt-2 leading-5 text-rail-muted">{metrics.map((m) => `${m.label} ${valueText(active.snapshot[m.key])}`).join(' · ')}</p>
    </div>}
  </div>;
}

export function MetricPicker({ metric, onChange, name }: { metric: Metric; onChange: (metric: Metric) => void; name: string }) {
  return <fieldset><legend className="sr-only">ตัวชี้วัด</legend><div className="flex flex-wrap gap-1">
    {metrics.map((item) => <label key={item.key} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-bold has-[:focus-visible]:outline-2 ${metric === item.key ? 'bg-primary text-paper' : 'bg-canvas text-muted'}`}>
      <input type="radio" name={name} checked={metric === item.key} onChange={() => onChange(item.key)} className="sr-only" />{item.label}</label>)}
  </div></fieldset>;
}
