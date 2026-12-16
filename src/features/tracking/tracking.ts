export type Metric = 'views' | 'likes' | 'comments' | 'shares';
export type Snapshot = { checked_at: string } & Record<Metric, number | null>;
export type SourceReport = { id: string; brand_name: string; run_id: string; created_at: string };
export type CompetitorClip = {
  observation_id: number; clip_id: number; video_id: string; brand: string; title: string; creator: string;
  views: string; sales: string; revenue: string; taken_at: string;
  tiktok_url: string; already_tracked: boolean; duration_seconds: number | null;
};
export type CompetitorBaseline = {
  observation_id: number; clip_id: number; video_id: string; brand: string;
  title: string; creator: string; views: string; sales: string; revenue: string; taken_at: string;
  duration_seconds: number | null;
};
export type CompetitorClipPage = {
  count: number; page: number; page_size: number; brands: string[]; results: CompetitorClip[];
};
export type TrackingFeedback = {
  id: number; outcome: 'positive' | 'mixed' | 'negative' | 'unclear';
  observations: string; next_action: string; author: string; created_at: string;
};
export type TrackedPost = {
  id: number; url: string; title: string; video_id: string; kol_name: string; thumbnail_url: string; created_at: string;
  duration_seconds: number | null; average_watch_seconds: number | null;
  published_at: string | null; active: boolean; status: string; message: string;
  next_check_at: string; snapshots: Snapshot[]; recommendation: string; adaptation: string;
  source_report: SourceReport | null; competitor_baseline: CompetitorBaseline | null;
  checkpoint: { target_at: string | null; status: 'pending' | 'captured' | 'late' | 'missed' | 'overdue'; checked_at: string | null };
  feedback: TrackingFeedback[];
};
export type TrackingData = { worker_online: boolean; posts: TrackedPost[] };
export type Alignment = 'age' | 'date';

export const outcomes: { value: TrackingFeedback['outcome']; label: string }[] = [
  { value: 'positive', label: 'ได้ผลดี' },
  { value: 'mixed', label: 'ได้ผลบางส่วน' },
  { value: 'negative', label: 'ยังไม่เป็นไปตามคาด' },
  { value: 'unclear', label: 'ข้อมูลยังไม่พอ' },
];

/** A clip picked from a competitor only to follow it, not one the team made. */
export const isCompetitorClip = (item: TrackedPost) => Boolean(item.competitor_baseline && !item.source_report);

/** The team's own clip is past 48 hours and nobody wrote what happened. Competitor clips need no feedback. */
export function feedbackDue(item: TrackedPost, now = Date.now()) {
  if (item.feedback.length || isCompetitorClip(item)) return false;
  return item.checkpoint.target_at ? item.checkpoint.status !== 'pending'
    : now - Date.parse(item.created_at) >= 48 * 3600000;
}

/** How far a clip is on its way to the 48-hour measurement, and what to do now. `share` goes from 0 to 1. */
export function checkpointProgress(item: TrackedPost, now = Date.now()): { share: number; text: string } {
  if (item.feedback.length) return { share: 1, text: 'บันทึก feedback แล้ว' };
  if (feedbackDue(item, now)) return { share: 1, text: 'ครบ 48 ชั่วโมง รอ feedback' };
  if (!item.checkpoint.target_at) return { share: 0, text: 'ไม่ทราบเวลาโพสต์' };
  const hours = (Date.parse(item.checkpoint.target_at) - now) / 3600000;
  return hours > 0 ? { share: Math.max(0, 1 - hours / 48), text: `อีก ${Math.ceil(hours)} ชั่วโมงครบ 48 ชั่วโมง` }
    : { share: 1, text: 'ครบ 48 ชั่วโมงแล้ว' };
}

export const metrics: { key: Metric; label: string }[] = [
  { key: 'views', label: 'ยอดวิว' }, { key: 'likes', label: 'ไลก์' },
  { key: 'comments', label: 'คอมเมนต์' }, { key: 'shares', label: 'แชร์' },
];
export const colors = ['var(--brand-a)', 'var(--brand-b)', 'var(--brand-c)', 'var(--slate)', 'var(--ink)'];
export const number = new Intl.NumberFormat('th-TH');
export const valueText = (value: number | null | undefined) => value == null ? '—' : number.format(value);
export const changeText = (value: number | null) => value == null ? '—' : `${value > 0 ? '+' : ''}${number.format(value)}`;
export const postTitle = (item: TrackedPost) => item.title || `โพสต์ ${item.video_id}`;
export const postStatus = (item: TrackedPost) => !item.active ? 'หยุดติดตาม' : item.status === 'failed'
  ? `ดึงไม่สำเร็จ: ${item.message}` : item.status === 'checking' ? 'กำลังดึงข้อมูล'
    : item.status === 'ready' ? 'ติดตามอยู่' : 'รอเก็บข้อมูล';
