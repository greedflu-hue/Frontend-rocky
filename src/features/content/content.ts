export const pillars = ['Awareness', 'Promotion', 'Education', 'Entertainment'] as const;
export const formats = ['Short Video', 'Single Image', 'Carousel Image', 'Image Album'] as const;
export const platformList = ['FB', 'IG', 'TikTok', 'X', 'YouTube'] as const;

export type ContentStatus = 'draft' | 'ai_reviewing' | 'need_revision' | 'pending_lead' | 'concept_approved'
  | 'draft_ai_reviewing' | 'draft_need_revision' | 'draft_pending_lead' | 'draft_approved' | 'posted';
export const draftStatuses: ContentStatus[] = ['concept_approved', 'draft_need_revision'];
export type Asset = { id: number; kind: 'draft' | 'proof'; platform: string; filename: string; content_type: string; size: number };

export type AiFeedback = {
  pass?: boolean; score?: number; summary?: string; strengths?: string[]; fixes?: string[]; error?: string;
  skipped?: string; // the manager who did not wait for a busy AI
};
export type ContentItem = {
  id: number; brief: number | null; creator: string; plan_date: string; pillar: string; platforms: string[]; format: string;
  concept_name: string; caption: string; hashtags: string; storyboard: string; remarks: string;
  ads: boolean; ad_budget: number | null; status: ContentStatus; ai_feedback: AiFeedback;
  lead_comment: string; decided_by: string | null; decided_at: string | null; submitted_at: string | null;
  draft_caption: string; draft_ai_feedback: AiFeedback; draft_lead_comment: string; draft_decided_by: string | null;
  draft_decided_at: string | null; actual_post_date: string | null; post_links: Record<string, string>; assets: Asset[];
  metrics: Record<string, Metrics>; performance_feedback: AiFeedback & { pending?: boolean }; draft_due?: string;
  ai_queued?: boolean; // the AI has not started reading, so the work can be taken back
  ai_retry_at?: string | null; // set while Google is too busy to review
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
  todo?: Todo[]; result_days?: number;
};
/** One of the person's own jobs, in any month, that waits for them. */
export type Todo = { id: number; month: string; name: string; plan_date: string; status: ContentStatus; missing: number; draft_due: string };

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
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
export const currentMonth = () => today().slice(0, 7);

/** Proof, links and numbers are asked only for the platforms the job was planned for. */
export const chosenPlatforms = (item: Pick<ContentItem, 'platforms'>) => platformList.filter((name) => item.platforms.includes(name));
export const lackingProof = (item: Pick<ContentItem, 'platforms' | 'assets'>) => chosenPlatforms(item)
  .filter((name) => !item.assets.some((asset) => asset.kind === 'proof' && asset.platform === name));

/** The four steps a job takes in the calendar. A brief, when there is one, comes before them. */
export const boardColumns: { title: string; statuses: ContentStatus[] }[] = [
  { title: 'Concept', statuses: ['draft', 'ai_reviewing', 'need_revision', 'pending_lead'] },
  { title: 'ดราฟต์', statuses: ['concept_approved', 'draft_ai_reviewing', 'draft_need_revision', 'draft_pending_lead'] },
  { title: 'โพสต์', statuses: ['draft_approved'] },
  { title: 'ผลลัพธ์', statuses: ['posted'] },
];
export const road = ['บรีฟ', ...boardColumns.map((column) => column.title)];
/** Where a job stands on the road, 1 to 4. */
export const stageOf = (status: ContentStatus) => boardColumns.findIndex((column) => column.statuses.includes(status)) + 1;

/** Whose move it is, and what the move is. */
export type Step = { turn: 'me' | 'wait' | 'done'; text: string };
export type Viewer = { username: string; owner: boolean };
export const turnLabels: Record<Step['turn'], string> = { me: 'ถึงตาคุณ', wait: 'รอคนอื่น', done: 'โพสต์แล้ว' };

/** `missing` and `lacking` count empty concept fields and platforms without proof; leave out what is not known. */
export function nextStep(job: { status: ContentStatus; creator: string; missing?: number; lacking?: number; results?: 'due' | 'reading' | 'failed' | 'in'; retry?: string | null }, viewer: Viewer): Step {
  const { status, creator, missing, lacking, results, retry } = job;
  const reading = (text: string): Step => ({ turn: 'wait', text: retry ? 'AI ไม่ว่าง รอลองใหม่' : text });
  const theirs = (mine: string, other: string): Step => creator === viewer.username ? { turn: 'me', text: mine } : { turn: 'wait', text: `รอ ${creator} ${other}` };
  const lead = (what: string): Step => viewer.owner ? { turn: 'me', text: `อ่านแล้วอนุมัติ ${what}` } : { turn: 'wait', text: `รออนุมัติ ${what}` };
  switch (status) {
    case 'draft': return theirs(missing === undefined ? 'เขียน concept แล้วส่งตรวจ' : missing ? `กรอก concept อีก ${missing} ช่อง` : 'ส่ง concept ให้ตรวจ', 'ส่ง concept');
    case 'ai_reviewing': return reading('AI กำลังตรวจ concept');
    case 'need_revision': return theirs('แก้ concept แล้วส่งใหม่', 'แก้ concept');
    case 'pending_lead': return lead('concept');
    case 'concept_approved': return theirs('ทำดราฟต์แล้วส่งตรวจ', 'ส่งดราฟต์');
    case 'draft_ai_reviewing': return reading('AI กำลังตรวจดราฟต์');
    case 'draft_need_revision': return theirs('แก้ดราฟต์แล้วส่งใหม่', 'แก้ดราฟต์');
    case 'draft_pending_lead': return lead('ดราฟต์');
    case 'draft_approved': return theirs(lacking === 0 ? 'ใส่วันที่โพสต์แล้วปิดงาน' : 'โพสต์ แล้วแนบหลักฐาน', 'โพสต์');
    case 'posted': return results === 'due' ? theirs('กรอกยอดหลังโพสต์', 'กรอกยอด') : results === 'failed' ? theirs('ส่งยอดให้ AI อีกครั้ง', 'ส่งยอดอีกครั้ง')
      : results === 'reading' ? reading('AI กำลังสรุปผล') : { turn: 'done', text: results === 'in' ? 'สรุปผลแล้ว' : 'โพสต์แล้ว' };
  }
}
/** Numbers are asked for once a post is `resultDays` old. */
export function itemStep(item: ContentItem, viewer: Viewer, resultDays = 7, now = today()): Step {
  const { pending, error, score } = item.performance_feedback;
  const old = item.actual_post_date ? (Date.parse(now) - Date.parse(item.actual_post_date)) / 86400000 >= resultDays : false;
  return nextStep({ status: item.status, creator: item.creator, missing: missingFields(item).length, lacking: lackingProof(item).length, retry: item.ai_retry_at,
    results: pending ? 'reading' : error ? 'failed' : score !== undefined ? 'in' : old && !Object.keys(item.metrics).length ? 'due' : undefined }, viewer);
}

/** Google was too busy to review. The time may have passed already while the job waits its turn. */
export function retryText(at: string, now = Date.now()): string {
  const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date(at));
  return `ระบบ${Date.parse(at) > now ? `จะลองใหม่เองราว ${clock} น.` : 'กำลังจะลองใหม่เอง'} ไม่ต้องส่งซ้ำ`;
}

/** Days until a moment ("2027-01-20" or "2027-01-20T12:00"), counted by Bangkok calendar days. */
export function daysUntil(value: string, now = new Date()): number {
  const day = (time: number) => Math.floor((time + 7 * 3600000) / 86400000);
  return day(Date.parse(`${value.slice(0, 10)}T00:00:00+07:00`)) - day(now.getTime());
}
export function dueLabel(value: string, now = new Date()): string {
  const left = daysUntil(value, now);
  return Number.isNaN(left) ? '' : left > 0 ? `อีก ${left} วัน` : left === 0 ? 'วันนี้' : `เลยมา ${-left} วัน`;
}
/** The same with what is due: "ส่งดราฟต์อีก 5 วัน". */
export function dueText(what: string, value: string, now = new Date()): string {
  const left = daysUntil(value, now);
  return Number.isNaN(left) ? '' : left < 0 ? `เลยวัน${what}มา ${-left} วัน` : what + dueLabel(value, now);
}

/** Where to look when this month is empty: the next month with work, or else the latest one before. */
export const nearestMonth = (months: string[], month: string) => months.find((entry) => entry > month) ?? months.filter((entry) => entry < month).at(-1);

/** The month as calendar cells, Monday first; null pads the first week. */
export function monthDays(month: string): (string | null)[] {
  const [year, number] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length }, (_, day) => `${month}-${String(day + 1).padStart(2, '0')}`)];
}
