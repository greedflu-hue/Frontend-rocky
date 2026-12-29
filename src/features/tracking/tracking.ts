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
  id: number; platform: Platform; page_name: string; url: string; title: string; video_id: string; kol_name: string; campaign: string; thumbnail_url: string; created_at: string;
  duration_seconds: number | null; average_watch_seconds: number | null;
  published_at: string | null; active: boolean; status: string; message: string;
  next_check_at: string | null; snapshots: Snapshot[]; recommendation: string; adaptation: string;
  source_report: SourceReport | null; competitor_baseline: CompetitorBaseline | null;
  checkpoint: { target_at: string | null; status: 'pending' | 'captured' | 'late' | 'missed' | 'overdue'; checked_at: string | null; snapshot: Snapshot | null };
  feedback: TrackingFeedback[];
  /** On one of our registered pages, whether the system found it or someone pasted its link. */
  own_page: boolean;
  /** False for a post the system found by itself and nobody has written notes on. */
  added_by_team: boolean;
  /** False while the system would find the post again and bring it back. */
  deletable: boolean;
  /** Costs and sales; the server sends them to operators only. */
  money: ClipMoney | null;
};
export type TrackingData = { worker_online: boolean; posts: TrackedPost[] };
export type Alignment = 'age' | 'date';

/** What each platform is called, and where its owner finds the average watch time. */
export const platforms = {
  tiktok: { label: 'TikTok', studio: 'TikTok Studio › โพสต์ › ดูข้อมูลวิเคราะห์' },
  youtube: { label: 'YouTube', studio: 'YouTube Studio › เนื้อหา › ข้อมูลวิเคราะห์' },
  facebook: { label: 'Facebook', studio: 'Meta Business Suite › ข้อมูลเชิงลึก › เนื้อหา' },
  instagram: { label: 'Instagram', studio: 'Meta Business Suite › ข้อมูลเชิงลึก › เนื้อหา' },
} as const;
export type Platform = keyof typeof platforms;

const linkRules: { host: RegExp; post: RegExp; example: string }[] = [
  { host: /^(?:www\.|m\.)?tiktok\.com$/, post: /^\/@[A-Za-z0-9._-]{1,100}\/video\/(\d{6,30})\/?$/, example: 'https://www.tiktok.com/@ชื่อ/video/รหัส' },
  { host: /^(?:(?:www\.|m\.|music\.)?youtube\.com|youtu\.be)$/, post: /^\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)?[A-Za-z0-9_-]{11}(?:[/?&]|$)/, example: 'https://www.youtube.com/watch?v=รหัส หรือ /shorts/รหัส' },
  { host: /^(?:www\.|m\.|web\.)?facebook\.com$/, post: /^\/(?:reel\/\d|videos\/\d|watch\/?\?(?:.*&)?v=\d|(?:permalink|story)\.php\?|[^/]+\/(?:posts\/\d|videos\/))/, example: 'https://www.facebook.com/reel/ตัวเลข หรือ /เพจ/posts/ตัวเลข' },
  { host: /^(?:www\.|m\.)?instagram\.com$/, post: /^\/(?:[^/]+\/)?(?:p|reel|reels|tv)\/[A-Za-z0-9_-]{5,}/, example: 'https://www.instagram.com/reel/รหัส' },
];
const shortLink = /^(https?:\/\/)?((vt|vm)\.tiktok\.com|fb\.watch|(www\.|m\.|web\.)?facebook\.com\/share)\//i;

/** What is wrong with a pasted post link, or ''. The server has the last word, and it alone knows whose Facebook or Instagram post it is. */
export function linkProblem(value: string, videoId = ''): string {
  const link = value.trim();
  if (!link) return 'วางลิงก์คลิปก่อน';
  if (shortLink.test(link)) return 'ลิงก์ย่อใช้ไม่ได้ เปิดลิงก์นี้ในเบราว์เซอร์แล้วคัดลอกลิงก์เต็มมาวาง';
  let url: URL;
  try { url = new URL(link); } catch { return 'ลิงก์ไม่ถูกต้อง คัดลอกลิงก์เต็มจากหน้าคลิปมาวาง'; }
  const rule = linkRules.find((entry) => entry.host.test(url.hostname));
  if (!rule) return 'ใช้ได้เฉพาะลิงก์ของ TikTok, YouTube, Facebook และ Instagram';
  if (/\/posts\/pfbid/i.test(url.pathname)) return 'ลิงก์ Facebook แบบ pfbid ใช้ไม่ได้ ถ้าเป็นวิดีโอ ให้เปิดคลิปแล้วคัดลอกลิงก์ที่มีตัวเลข';
  const tiktok = rule === linkRules[0];
  const match = rule.post.exec(tiktok ? url.pathname : url.pathname + url.search);
  if (url.protocol !== 'https:' || !match) return `ลิงก์ต้องเป็นแบบ ${rule.example}`;
  return videoId && (!tiktok || match[1] !== videoId) ? `ลิงก์นี้ไม่ใช่คลิปที่เลือกไว้ (รหัส ${videoId})` : '';
}

export const outcomes: { value: TrackingFeedback['outcome']; label: string }[] = [
  { value: 'positive', label: 'ได้ผลดี' },
  { value: 'mixed', label: 'ได้ผลบางส่วน' },
  { value: 'negative', label: 'ยังไม่เป็นไปตามคาด' },
  { value: 'unclear', label: 'ข้อมูลยังไม่พอ' },
];

/** A clip picked from a competitor only to follow it, not one the team made. */
export const isCompetitorClip = (item: TrackedPost) => Boolean(item.competitor_baseline && !item.source_report);

export type Source = 'all' | 'page' | 'added';
export const sourceText = (item: Pick<TrackedPost, 'own_page'>) => item.own_page ? 'เพจของเรา' : 'เพิ่มเอง';
export const fromSource = (item: Pick<TrackedPost, 'own_page'>, source: Source) => source === 'all' || (source === 'page') === Boolean(item.own_page);

/** The team's own clip is past 48 hours and nobody wrote what happened. Competitor clips and posts the system found by itself need no feedback. */
export type Growth = { label: string; from: number; to: number; hours: number };
/** How much a figure grew over the spans there is data for: the last round, 6 and 24 hours once collected that long, and since the start. */
export function growthSpans(snapshots: TrackedPost['snapshots'], metric: Metric): Growth[] {
  const read = snapshots.flatMap((snapshot) => snapshot[metric] == null ? [] : [{ at: Date.parse(snapshot.checked_at), value: snapshot[metric] }]);
  const first = read[0], last = read.at(-1);
  if (!first || !last || first === last) return [];
  const since = (label: string, start: typeof first) => ({ label, from: start.value, to: last.value, hours: (last.at - start.at) / 3600000 });
  // Rounds are not exactly an hour apart, so one a few minutes short of the span still counts.
  const spans = [6, 24].flatMap((hours) => {
    const start = read.filter((entry) => last.at - entry.at >= (hours - .25) * 3600000).at(-1);
    return start && start !== first ? [since(`${hours} ชั่วโมงล่าสุด`, start)] : [];
  });
  const before = read.at(-2)!;
  return [...before === first ? [] : [since('รอบล่าสุด', before)], ...spans, since('ตั้งแต่เริ่มเก็บ', first)];
}
export const hoursText = (hours: number) => hours < 1 ? `${Math.max(1, Math.round(hours * 60))} นาที` : `${Math.round(hours)} ชั่วโมง`;

/** Comparing clips, feedback, brand reports, watch time and costs. The team does not use them yet, so the pages leave them out; true brings them all back. */
export const teamTools: boolean = false;

export function feedbackDue(item: TrackedPost, now = Date.now()) {
  if (item.feedback.length || isCompetitorClip(item) || item.added_by_team === false) return false;
  return item.checkpoint.target_at ? item.checkpoint.status !== 'pending'
    : now - Date.parse(item.created_at) >= 48 * 3600000;
}

/** Views 48 hours after publishing, the only figure fair to compare between clips: one added late has older, larger numbers at its own end. */
export function viewsAt48Hours(item: TrackedPost): number | null {
  if (!item.published_at) return null;
  const due = Date.parse(item.published_at) + 48 * 3600000;
  // Checks are hourly, so the first one after the mark is at most an hour late; one more hour allows for a failed check.
  const snapshot = item.snapshots.find((entry) => Date.parse(entry.checked_at) >= due);
  return snapshot && Date.parse(snapshot.checked_at) <= due + 2 * 3600000 ? snapshot.views : null;
}

/** How long after publishing a figure was taken, in words. */
export function ageText(published: string | null, at: string): string {
  if (!published) return '';
  const hours = Math.round((Date.parse(at) - Date.parse(published)) / 3600000);
  return hours < 0 ? '' : hours < 72 ? `${hours} ชั่วโมงหลังโพสต์` : `${number.format(Math.floor(hours / 24))} วันหลังโพสต์`;
}

/** How far a clip is on its way to the 48-hour measurement, and what to do now. `share` goes from 0 to 1. */
export function checkpointProgress(item: TrackedPost, now = Date.now(), asksFeedback = true): { share: number; text: string } {
  if (asksFeedback && item.feedback.length) return { share: 1, text: 'บันทึก feedback แล้ว' };
  if (asksFeedback && feedbackDue(item, now)) return { share: 1, text: 'ครบ 48 ชั่วโมง รอ feedback' };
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
/** The account an Instagram post link names, or ''. */
export const instagramAccount = (url: string) => url.trim().match(/^https:\/\/(?:www\.|m\.)?instagram\.com\/([^/?#]+)\/(?:p|reel|reels|tv)\//i)?.[1] ?? '';
/** An Instagram link that does not say whose post it is; the server needs the name unless the post is ours. */
export const needsAccount = (url: string) => /^https:\/\/(?:www\.|m\.)?instagram\.com\/(?:p|reel|reels|tv)\//i.test(url.trim());
/** Another account's Instagram post: the server stores its link with the account name, ours without. */
export const isPublicInstagram = (item: Pick<TrackedPost, 'platform' | 'url'>) => item.platform === 'instagram' && Boolean(instagramAccount(item.url));
export const creatorHandle = (item: Pick<TrackedPost, 'url'>) => item.url.match(/tiktok\.com\/(@[^/]+)/i)?.[1]
  ?? (instagramAccount(item.url) && `@${instagramAccount(item.url)}`);
export const platformName = (item: Pick<TrackedPost, 'platform'>) => platforms[item.platform]?.label ?? item.platform;
export const creatorName = (item: TrackedPost) => creatorHandle(item) || item.page_name;
export const postTitle = (item: TrackedPost) => item.title || `คลิป ${creatorName(item) || platformName(item)} (…${item.video_id.slice(-4)})`;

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
/** How many clips still get new numbers; one whose 48 hours are over or that was stopped does not. */
export function followingText(posts: TrackedPost[]) {
  const count = posts.filter((item) => item.active && !trackingDone(item)).length;
  return !count ? 'ตอนนี้ไม่มีคลิปที่กำลังติดตาม' : `กำลังติดตาม ${count === posts.length ? count : `${count} จาก ${posts.length}`} คลิป`;
}
export const postStatus = (item: TrackedPost) => !item.active ? 'หยุดติดตาม' : item.status === 'failed'
  ? 'ดึงยอดไม่สำเร็จ' : item.status === 'finished' ? 'ครบ 48 ชั่วโมงแล้ว' : item.status === 'checking' ? 'กำลังดึงข้อมูล'
    : item.status === 'ready' ? 'ติดตามอยู่' : 'รอเก็บข้อมูล';
