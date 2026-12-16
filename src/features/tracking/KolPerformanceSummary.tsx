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
    <h2 id="kol-performance-title" className="font-semibold">Performance ที่ 48 ชั่วโมง · KOL / ช่อง</h2>
    <p className="mt-1 text-xs leading-5 text-muted">
      ค่าเฉลี่ยใช้เฉพาะ snapshot สถานะ “เก็บได้ตามกำหนด” และมีตัวเลขวิว; แสดงจำนวนตัวอย่างเพื่อช่วยตีความ ไม่ใช่การการันตีผลงาน
    </p>
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <caption className="sr-only">ค่าเฉลี่ยยอดวิว checkpoint 48 ชั่วโมง แยกตาม KOL หรือช่อง</caption>
        <thead className="bg-canvas text-xs text-muted">
          <tr>
            <th scope="col" className="p-3">KOL / ช่อง</th>
            <th scope="col" className="p-3">โพสต์ที่ติดตาม</th>
            <th scope="col" className="p-3">ตัวอย่าง checkpoint</th>
            <th scope="col" className="p-3">วิวเฉลี่ยที่ 48 ชม.</th>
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
              <td className="p-3 tabular-nums">{summary.checkpointViews.length} / {summary.posts}</td>
              <td className="p-3 font-semibold tabular-nums">{average == null ? '—' : number.format(Math.round(average))}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
  </section>;
}
