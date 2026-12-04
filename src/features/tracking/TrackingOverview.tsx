import { Activity, Clock3, Video } from 'lucide-react';
import { formatDate } from '../../lib/presentation';
import type { TrackedPost } from './tracking';

export function TrackingOverview({ posts }: { posts: TrackedPost[] }) {
  const activeCount = posts.filter((item) => item.active).length;
  const kolCount = posts.filter((item) => item.kol_name.trim()).length;
  const latestSnapshot = posts.flatMap((item) => item.snapshots)
    .reduce<(typeof posts)[number]['snapshots'][number] | null>((latest, snapshot) =>
      !latest || Date.parse(snapshot.checked_at) > Date.parse(latest.checked_at) ? snapshot : latest, null);
  const cards = [
    { label: 'คลิปทั้งหมด', value: posts.length, icon: Video, note: 'ในคลังติดตาม' },
    { label: 'กำลังติดตาม', value: activeCount, icon: Activity, note: 'เปิดสถานะติดตามไว้' },
    { label: 'โพสต์ที่จัดกลุ่ม', value: kolCount, icon: Video, note: 'มีชื่อ KOL/ช่องกำกับ' },
    { label: 'ข้อมูลล่าสุด', value: latestSnapshot ? formatDate(latestSnapshot.checked_at) : 'ยังไม่มี', icon: Clock3, note: 'เวลาที่บันทึกจริง' },
  ];

  return <section className="track-stats" aria-label="ภาพรวมการติดตาม">
    {cards.map(({ label, value, icon: Icon, note }) => <article key={label} className="track-stat">
      <div className="track-stat__head">
        <p>{label}</p>
        <Icon aria-hidden="true" className="h-5 w-5" />
      </div>
      <p className={`track-stat__value${label === 'ข้อมูลล่าสุด' ? ' track-stat__value--date' : ''}`}>{value}</p>
      <p className="track-stat__note">{note}</p>
    </article>)}
  </section>;
}
