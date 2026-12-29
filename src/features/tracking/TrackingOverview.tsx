import { formatDate } from '../../lib/presentation';
import { followingText, type TrackedPost } from './tracking';

export function TrackingOverview({ posts }: { posts: TrackedPost[] }) {
  const latest = Math.max(...posts.flatMap((item) => item.snapshots.map((snapshot) => Date.parse(snapshot.checked_at))));
  if (!posts.length) return null;
  return <p className="tk-facts" aria-label="ภาพรวมการติดตาม">
    <strong>{followingText(posts)}</strong>{' '}
    {Number.isFinite(latest) ? `เก็บยอดล่าสุด ${formatDate(new Date(latest).toISOString())}` : 'ยังไม่มียอดที่เก็บได้'}
  </p>;
}
