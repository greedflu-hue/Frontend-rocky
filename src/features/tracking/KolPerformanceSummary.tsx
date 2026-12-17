import { ScrollHint } from '../../components/ScrollHint';
import { panelStyles } from '../../components/uiStyles';
import { number } from './tracking';
import type { TrackedPost } from './tracking';

type KolSummary = { name: string; posts: number; checkpointViews: number[] };

function viewsAtCheckpoint(post: TrackedPost) {
  const checkedAt = post.checkpoint.checked_at;
  if (!checkedAt || post.checkpoint.status !== 'captured') return null;
  const targetTime = Date.parse(checkedAt);
  const snapshot = post.snapshots.find((item) => Date.parse(item.checked_at) === targetTime);
  return snapshot?.views ?? null;
}

export function KolPerformanceSummary({ posts }: { posts: TrackedPost[] }) {
  const groups = new Map<string, KolSummary>();
  for (const post of posts) {
    const name = post.kol_name.trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const group = groups.get(key) ?? { name, posts: 0, checkpointViews: [] };
    group.posts += 1;
    const views = viewsAtCheckpoint(post);
    if (views != null) group.checkpointViews.push(views);
    groups.set(key, group);
  }
  const summaries = [...groups.values()].sort((first, second) => {
    const firstAverage = first.checkpointViews.length
      ? first.checkpointViews.reduce((sum, views) => sum + views, 0) / first.checkpointViews.length : null;
    const secondAverage = second.checkpointViews.length
      ? second.checkpointViews.reduce((sum, views) => sum + views, 0) / second.checkpointViews.length : null;
    if (firstAverage == null) return secondAverage == null ? first.name.localeCompare(second.name) : 1;
    return secondAverage == null ? -1 : secondAverage - firstAverage;
  });
  if (!summaries.length) return null;

  return <section className={`${panelStyles} track-panel mb-6 p-4 sm:p-5`} aria-labelledby="kol-performance-title">
    <h2 id="kol-performance-title" className="font-semibold">ยอดวิวเฉลี่ยที่ 48 ชั่วโมง แยกตาม KOL หรือช่อง</h2>
    <p className="mt-1 text-xs leading-5 text-muted">
      คิดเฉพาะคลิปที่เก็บยอดได้ตรงเวลา 48 ชั่วโมง ยิ่งมีหลายคลิปยิ่งเชื่อถือได้
    </p>
    <div className="mt-4"><ScrollHint><div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <caption className="sr-only">ยอดวิวเฉลี่ยที่ 48 ชั่วโมงของแต่ละ KOL หรือช่อง</caption>
        <thead className="bg-canvas text-xs text-muted">
          <tr>
            <th scope="col" className="p-3">KOL / ช่อง</th>
            <th scope="col" className="p-3">คลิปที่ติดตาม</th>
            <th scope="col" className="p-3">คลิปที่ใช้คิด</th>
            <th scope="col" className="p-3">วิวเฉลี่ย</th>
          </tr>
        </thead>
        <tbody>
          {summaries.map((summary) => {
            const average = summary.checkpointViews.length
              ? summary.checkpointViews.reduce((sum, views) => sum + views, 0) / summary.checkpointViews.length
              : null;
            return <tr key={summary.name.toLocaleLowerCase()} className="border-t border-line">
              <th scope="row" className="p-3 font-semibold">{summary.name}</th>
              <td className="p-3 tabular-nums">{summary.posts}</td>
              <td className="p-3 tabular-nums">{summary.checkpointViews.length}</td>
              <td className="p-3 font-semibold tabular-nums">{average == null ? '—' : number.format(Math.round(average))}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div></ScrollHint></div>
  </section>;
}
