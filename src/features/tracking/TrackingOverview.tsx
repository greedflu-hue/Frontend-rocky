import { formatDate } from '../../lib/presentation';
import type { TrackedPost } from './tracking';

export function TrackingOverview({ posts }: { posts: TrackedPost[] }) {
  const activeCount = posts.filter((item) => item.active).length;
  const latest = Math.max(...posts.flatMap((item) => item.snapshots.map((snapshot) => Date.parse(snapshot.checked_at))));
  if (!posts.length) return null;
  return <p className="tk-facts" aria-label="ภาพรวมการติดตาม">
    <strong>กำลังติดตาม {activeCount === posts.length ? activeCount : `${activeCount} จาก ${posts.length}`} คลิป</strong>{' '}
    {Number.isFinite(latest) ? `เก็บยอดล่าสุด ${formatDate(new Date(latest).toISOString())}` : 'ยังไม่มียอดที่เก็บได้'}
  </p>;
}
