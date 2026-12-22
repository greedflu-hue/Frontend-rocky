import type { ClipMoney } from './clipMoney';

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
  id: number; url: string; title: string; video_id: string; kol_name: string; campaign: string; thumbnail_url: string; created_at: string;
  duration_seconds: number | null; average_watch_seconds: number | null;
  published_at: string | null; active: boolean; status: string; message: string;
  next_check_at: string | null; snapshots: Snapshot[]; recommendation: string; adaptation: string;
  source_report: SourceReport | null; competitor_baseline: CompetitorBaseline | null;
  checkpoint: { target_at: string | null; status: 'pending' | 'captured' | 'late' | 'missed' | 'overdue'; checked_at: string | null; snapshot: Snapshot | null };
  feedback: TrackingFeedback[];
  /** Costs and sales; the server sends them to operators only. */
  money: ClipMoney | null;
};
export type TrackingData = { worker_online: boolean; posts: TrackedPost[] };
export type Alignment = 'age' | 'date';

/** What is wrong with a pasted clip link, or ''. Same rule as `parse_post_url` on the server, which still has the last word. */
export function linkProblem(value: string, videoId = ''): string {
  const link = value.trim();
  if (!link) return 'วางลิงก์คลิป TikTok ก่อน';
  if (/^(https?:\/\/)?(vt|vm)\.tiktok\.com\//i.test(link)) return 'ลิงก์ย่อใช้ไม่ได้ เปิดลิงก์นี้ในเบราว์เซอร์แล้วคัดลอกลิงก์เต็มมาวาง';
  const match = /^https:\/\/(?:www\.|m\.)?tiktok\.com\/@[A-Za-z0-9._-]{1,100}\/video\/(\d{6,30})\/?(?:[?#].*)?$/i.exec(link);
  if (!match) return 'ลิงก์ต้องเป็นแบบ https://www.tiktok.com/@ชื่อ/video/รหัส';
  return videoId && match[1] !== videoId ? `ลิงก์นี้ไม่ใช่คลิปที่เลือกไว้ (รหัส ${videoId})` : '';
}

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
/** One easily told apart colour per line, so the chart compares at most this many clips. */
export const colors = ['var(--brick)', 'var(--ink)', '#2f6fb0', '#c77700', '#0f8a6a'];
export const number = new Intl.NumberFormat('th-TH');
export const valueText = (value: number | null | undefined) => value == null ? '—' : number.format(value);
export const changeText = (value: number | null) => value == null ? '—' : `${value > 0 ? '+' : ''}${number.format(value)}`;
export const baht = (value: number | null) => value == null ? '—' : `฿${number.format(value)}`;
export const perBahtText = (value: number | null) => value == null ? '—' : `${value.toLocaleString('th-TH', { maximumFractionDigits: 2 })} บาท`;
export const creatorHandle = (item: Pick<TrackedPost, 'url'>) => item.url.match(/tiktok\.com\/(@[^/]+)/i)?.[1] ?? '';
export const postTitle = (item: TrackedPost) => item.title || `คลิป ${creatorHandle(item) || 'TikTok'} (…${item.video_id.slice(-4)})`;

/** The clips drawn first: the one the user came from, then the newest with figures. Each place in the list keeps its colour. */
export function startingClips(posts: TrackedPost[], first?: number): (number | null)[] {
  const ids = posts.filter((item) => item.id !== first && item.snapshots.some((snapshot) => snapshot.views != null)).map((item) => item.id);
  const picked = first == null ? ids : [first, ...ids];
  return colors.map((_, index) => picked[index] ?? null);
}

/** Takes a clip off the chart, or gives it the first free colour. A full chart stays as it is. */
export function toggleClip(slots: (number | null)[], id: number): (number | null)[] {
  if (slots.includes(id)) return slots.map((entry) => entry === id ? null : entry);
  const free = slots.indexOf(null);
  return slots.map((entry, index) => index === free ? id : entry);
}
/** Its 48 hours are over (or its last capture failed for good), so there is nothing left to stop or resume. */
export const trackingDone = (item: TrackedPost) => item.status === 'finished' || item.checkpoint.status === 'missed';
export const postStatus = (item: TrackedPost) => !item.active ? 'หยุดติดตาม' : item.status === 'failed'
  ? 'ดึงยอดไม่สำเร็จ' : item.status === 'finished' ? 'ครบ 48 ชั่วโมงแล้ว' : item.status === 'checking' ? 'กำลังดึงข้อมูล'
    : item.status === 'ready' ? 'ติดตามอยู่' : 'รอเก็บข้อมูล';
