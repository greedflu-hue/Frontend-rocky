export const pillars = ['Awareness', 'Promotion', 'Education', 'Entertainment'] as const;
export const formats = ['Short Video', 'Single Image', 'Carousel Image', 'Image Album'] as const;
export const platformList = ['FB', 'IG', 'TikTok', 'X', 'YouTube'] as const;

export type ContentStatus = 'draft' | 'ai_reviewing' | 'need_revision' | 'pending_lead' | 'concept_approved'
  | 'draft_ai_reviewing' | 'draft_need_revision' | 'draft_pending_lead' | 'draft_approved' | 'posted';
export const statusLabels: Record<ContentStatus, string> = {
  draft: 'ร่าง', ai_reviewing: 'AI กำลังตรวจ', need_revision: 'ต้องแก้ไข',
  pending_lead: 'รอผู้ดูแลหลักอนุมัติ', concept_approved: 'Concept อนุมัติแล้ว — รอส่งดราฟต์',
  draft_ai_reviewing: 'AI กำลังตรวจดราฟต์', draft_need_revision: 'ดราฟต์ต้องแก้ไข',
  draft_pending_lead: 'ดราฟต์รอผู้ดูแลหลักอนุมัติ', draft_approved: 'ดราฟต์อนุมัติแล้ว — รอโพสต์', posted: 'โพสต์แล้ว',
};
export const draftStatuses: ContentStatus[] = ['concept_approved', 'draft_need_revision'];
export type Asset = { id: number; kind: 'draft' | 'proof'; platform: string; filename: string; content_type: string; size: number };

export type AiFeedback = {
  pass?: boolean; score?: number; summary?: string; strengths?: string[]; fixes?: string[]; error?: string;
};
export type ContentItem = {
  id: number; brief: number | null; creator: string; plan_date: string; pillar: string; platforms: string[]; format: string;
  concept_name: string; caption: string; hashtags: string; storyboard: string; remarks: string;
  ads: boolean; ad_budget: number | null; status: ContentStatus; ai_feedback: AiFeedback;
  lead_comment: string; decided_by: string | null; decided_at: string | null; submitted_at: string | null;
  draft_caption: string; draft_ai_feedback: AiFeedback; draft_lead_comment: string; draft_decided_by: string | null;
  draft_decided_at: string | null; actual_post_date: string | null; post_links: Record<string, string>; assets: Asset[];
  metrics: Record<string, Metrics>; performance_feedback: AiFeedback & { pending?: boolean };
};
export type Metrics = Record<'views' | 'likes' | 'comments' | 'shares', number>;
export const metricLabels = { views: 'ยอดวิว', likes: 'ไลก์', comments: 'คอมเมนต์', shares: 'แชร์' } as const;
export const verdictFor = (score: number) => score >= 80 ? 'ดี' : score >= 60 ? 'พอใช้' : 'ควรปรับปรุง';
export type ItemPlace = { id: number; month: string | null };
/** Opens the calendar on the month of this item, with its details shown. */
export const itemPath = ({ id, month }: ItemPlace) => `/content?${month ? `month=${month}&` : ''}item=${id}`;
export type Overview = {
  reminder: { due_at: string; target_month: string; days_left: number } | null;
  creator: boolean; owner: boolean; waiting_for_lead: number | null;
  notices?: { id: number; text: string; created_at: string; automatic?: boolean; item?: ItemPlace | null; brief?: number | null }[]; // absent until the API has them
  brief_waiting?: { count: number; id: number; answer: boolean } | null;
  waiting_item?: ItemPlace | null; results_due?: number; results_item?: ItemPlace | null; revise_to_lead?: boolean;
};

/** The lead sent it back after the AI passed it, and the settings let it skip the AI this time. */
export const straightToLead = (item: ContentItem, setting?: boolean) => !!setting
  && ((item.status === 'need_revision' && !!item.ai_feedback.pass) || (item.status === 'draft_need_revision' && !!item.draft_ai_feedback.pass));

export const canEdit = (item: ContentItem) => item.status === 'draft' || item.status === 'need_revision';

/** What the API asks for before a review, in form order, with the id of its field in the edit form. */
const required = [
  ['plan_date', 'วันที่โพสต์', 'content-date'], ['pillar', 'Content Pillar', 'content-pillar'],
  ['platforms', 'แพลตฟอร์ม', 'content-platform-FB'], ['format', 'Format', 'content-format'],
  ['concept_name', 'ชื่อ concept', 'content-name'], ['caption', 'แคปชัน', 'content-caption'],
  ['hashtags', 'แฮชแท็ก', 'content-hashtags'], ['storyboard', 'Story Board', 'content-story'],
] as const;
export function missingFields(item: Pick<ContentItem, typeof required[number][0] | 'ads' | 'ad_budget'>) {
  const missing: { label: string; field: string }[] = required.filter(([key]) => !item[key].length).map(([, label, field]) => ({ label, field }));
  return item.ads && item.ad_budget === null ? [...missing, { label: 'งบ Ads', field: 'content-budget' }] : missing;
}

export function monthLabel(month: string) {
  return new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' })
    .format(new Date(month + '-15T00:00:00+07:00'));
}
export function shiftMonth(month: string, step: number) {
  const [year, number] = month.split('-').map(Number);
  const moved = new Date(Date.UTC(year, number - 1 + step, 1));
  return `${moved.getUTCFullYear()}-${String(moved.getUTCMonth() + 1).padStart(2, '0')}`;
}
/** The wording of the Brief & Flow table: a first notice, then the last three days, then the due day itself. */
export function reminderText({ due_at, target_month, days_left }: NonNullable<Overview['reminder']>) {
  const work = `Content Calendar + Concept ของเดือน${monthLabel(target_month)}`;
  const [day, hour, minute] = ['day', 'hour', 'minute'].map((type) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Bangkok' })
    .formatToParts(new Date(due_at)).find((part) => part.type === type)!.value);
  const detail = `ส่งภายในวันที่ ${day} เวลา ${hour}.${minute} น.`;
  if (days_left > 3) return { title: `กำหนดส่ง ${work}`, detail };
  if (days_left > 0) return { title: `เหลือเวลาอีก ${days_left} วัน ถึงกำหนดส่งงาน`, detail: `${work} ${detail}` };
  return { title: `วันนี้ถึงกำหนดส่งงาน ก่อนเวลา ${hour}.${minute} น.`, detail: work };
}
export const currentMonth = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date());

/** Proof, links and numbers are asked only for the platforms the job was planned for. */
export const chosenPlatforms = (item: Pick<ContentItem, 'platforms'>) => platformList.filter((name) => item.platforms.includes(name));
export const lackingProof = (item: Pick<ContentItem, 'platforms' | 'assets'>) => chosenPlatforms(item)
  .filter((name) => !item.assets.some((asset) => asset.kind === 'proof' && asset.platform === name));

export const steps = ['concept ผ่าน', 'ส่งดราฟต์ผ่าน AI', 'ดราฟต์อนุมัติ', 'แนบหลักฐานครบ', 'โพสต์แล้ว'] as const;
export function stepsDone(item: Pick<ContentItem, 'status' | 'platforms' | 'assets'>) {
  if (item.status === 'posted') return 5;
  if (item.status === 'draft_approved') return lackingProof(item).length ? 3 : 4;
  if (item.status === 'draft_pending_lead') return 2;
  return draftStatuses.includes(item.status) || item.status === 'draft_ai_reviewing' ? 1 : 0;
}

export const boardColumns: { title: string; statuses: ContentStatus[] }[] = [
  { title: 'ร่าง', statuses: ['draft'] },
  { title: 'รอตรวจ', statuses: ['ai_reviewing', 'pending_lead', 'draft_ai_reviewing', 'draft_pending_lead'] },
  { title: 'ต้องแก้', statuses: ['need_revision', 'draft_need_revision'] },
  { title: 'ทำดราฟต์', statuses: ['concept_approved'] },
  { title: 'โพสต์', statuses: ['draft_approved', 'posted'] },
];

/** Where to look when this month is empty: the next month with work, or else the latest one before. */
export const nearestMonth = (months: string[], month: string) => months.find((entry) => entry > month) ?? months.filter((entry) => entry < month).at(-1);

/** The month as calendar cells, Monday first; null pads the first week. */
export function monthDays(month: string): (string | null)[] {
  const [year, number] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length }, (_, day) => `${month}-${String(day + 1).padStart(2, '0')}`)];
}
