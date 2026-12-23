import { nextStep, stageOf, type ContentStatus, type Step, type Viewer } from '../content/content';

export type BriefStatus = 'draft' | 'sent' | 'changes_requested' | 'accepted';
export type BriefData = { platforms?: string[] } & { [key: string]: string | string[] | undefined };
export type BriefSummary = {
  id: number; kol: string; manager: string; status: BriefStatus; campaign: string; main_product: string; platforms: string[];
  post_at: string; draft_due: string; item: { id: number; month: string; status: ContentStatus; ai_retry_at?: string | null } | null;
};
export type Angle = Record<'title' | 'audience' | 'hook' | 'proof' | 'why', string>;
export type AiDraft = {
  angles: Angle[]; direction: string; checks: Record<string, string[]>;
  status: 'queued' | 'running' | 'complete' | 'failed'; asked: string[]; fields: Record<string, string>; before: Record<string, string>; missing: string[]; message: string;
};
export type Brief = BriefSummary & {
  ai?: AiDraft | null;
  data: BriefData; proposal?: BriefData; tag: string; version: number; updated_at: string; updated_by: string | null;
  messages: { id: number; author: string; text: string; created_at: string }[];
};
export type BriefList = { briefs: BriefSummary[]; kols: { id: number; username: string }[] };

type Field = { key: string; label: string; max?: number; rows?: number; hint?: string; type?: 'moment' | 'platforms'; suggestions?: string[] };
/** `more`: useful but seldom needed, so it stays folded until it holds something. */
type Group = { title: string; more?: boolean; fields: Field[] };

const product = (n: number): Group => ({ title: `สินค้า ${n}`, more: n > 1, fields: [
  { key: `product_${n}_brand`, label: 'แบรนด์', max: 100 }, { key: `product_${n}_name`, label: 'ชื่อสินค้า', max: 200 },
  { key: `product_${n}_price`, label: 'ราคา', max: 50 }, { key: `product_${n}_info`, label: 'ข้อมูลสินค้า', max: 2000, rows: 4 },
  { key: `product_${n}_selling`, label: 'จุดขายของสินค้า', max: 2000, rows: 4 }, { key: `product_${n}_link`, label: 'ลิงก์สินค้าหรือรูป', max: 500 },
] });
const scene = (title: string, index: number): Group => ({ title: `Scene ${String(index + 1).padStart(2, '0')}: ${title}`, more: index > 0, fields: [
  { key: `scene_${index + 1}_points`, label: 'ประเด็นที่อยากให้พูด', max: 500, rows: 3 }, { key: `scene_${index + 1}_hook`, label: 'ตัวอย่าง Hook', max: 500, rows: 2 },
  { key: `scene_${index + 1}_visual`, label: 'ภาพที่ต้องการ (Visual)', max: 500, rows: 2 }, { key: `scene_${index + 1}_ref`, label: 'Reference', max: 500, rows: 1 },
] });

/** The four parts of the Standard Guideline KOL Brief, in its order. The keys and limits match briefs.py. */
export const parts: { title: string; hint: string; groups: Group[] }[] = [
  { title: 'ภาพรวม', hint: 'ช่องที่เขียนว่า ต้องมี ต้องกรอกให้ครบก่อนส่ง ที่เหลือใส่ทีหลังได้', groups: [
    { title: 'ข้อมูลเบื้องต้น', fields: [{ key: 'campaign', label: 'แคมเปญ', max: 150 }, { key: 'main_product', label: 'สินค้าหลัก', max: 200 }] },
    { title: 'ไทม์ไลน์', fields: [{ key: 'draft_due', label: 'วันนัดส่งดราฟต์', type: 'moment' }, { key: 'post_at', label: 'วันและเวลาโพสต์', type: 'moment' },
      { key: 'platforms', label: 'แพลตฟอร์ม', type: 'platforms' }] },
    { title: 'รายละเอียดงาน', fields: [{ key: 'scope', label: 'งานที่ต้องส่ง', max: 500, rows: 2, hint: '1 TikTok video + 1 IG Story' }, { key: 'clip_length', label: 'ความยาวคลิป', max: 50, hint: '30–60 วินาที' }] },
    { title: 'ค่าใช้จ่าย', more: true, fields: [{ key: 'budget', label: 'บัดเจท', max: 100 }, { key: 'credit_term', label: 'Credit term', max: 200 }] },
    { title: 'สิ่งที่ต้องการเน้นเป็นพิเศษ', more: true, fields: [{ key: 'focus', label: 'สิ่งที่ต้องเน้น', max: 2000, rows: 3 }, { key: 'sales_channel', label: 'ช่องทางการสั่งซื้อ', max: 500 },
      { key: 'asset_links', label: 'ลิงก์รูปภาพและโลโก้', max: 1000 }] },
    { title: 'แฮชแท็กและแคปชัน', more: true, fields: [{ key: 'brand_account', label: 'Brand Account', max: 100, hint: '@' }, { key: 'hashtags', label: 'แฮชแท็ก', max: 500, hint: '#Brand #Campaign' },
      { key: 'caption', label: 'แคปชัน', max: 5000, rows: 3 }] },
  ] },
  { title: 'ข้อมูลสินค้า', hint: 'เลือกจาก Our Brand แล้วราคา ข้อมูล และจุดขายจะเติมให้เอง หรือพิมพ์เองก็ได้', groups: [product(1), product(2)] },
  { title: 'ตัวอย่างที่ต้องการ', hint: 'ช่วยให้เห็นภาพเดียวกันก่อนถ่าย ข้ามได้ถ้ายังไม่มี', groups: [
    { title: 'การแต่งหน้าและแต่งตัว', fields: [{ key: 'makeup', label: 'การแต่งหน้า', max: 500, rows: 2 }, { key: 'outfit', label: 'การแต่งกาย', max: 500, rows: 2 }] },
    { title: 'Mood & Tone', fields: [{ key: 'mood', label: 'โทนภาพ', max: 300, suggestions: ['สว่าง', 'สะอาด', 'ไลฟ์สไตล์', 'เรียบหรู'] }, { key: 'location', label: 'สถานที่หรือแสง', max: 300 }] },
    { title: 'สไตล์ที่ต้องการ', fields: [{ key: 'style', label: 'รูปแบบคลิป', max: 300, suggestions: ['รีวิว', 'รูทีน', 'แก้ปัญหา', 'แกะกล่อง'] }] },
    { title: 'Ref', fields: [{ key: 'ref_links', label: 'ลิงก์คลิปหรือรูปตัวอย่าง (บรรทัดละ 1 ลิงก์)', max: 2000, rows: 4 }] },
  ] },
  { title: 'Story Board', hint: 'เริ่มจากฉากเปิดก่อน ฉากอื่นเพิ่มเท่าที่ต้องใช้', groups: ['เปิด Hook 3 วินาทีแรก', 'ประเด็นสำคัญที่ต้องพูดถึง', 'ข้อมูลสินค้า', 'จุดขายและประสบการณ์ใช้งาน', 'ปิดคลิป & ช่องทางการขาย'].map(scene) },
];

/** What a brief needs before it can be sent; the server's briefs.REQUIRED decides. All of it is in the first part. */
export const needed = [['campaign', 'แคมเปญ'], ['main_product', 'สินค้าหลัก'], ['post_at', 'วันและเวลาโพสต์'], ['draft_due', 'วันนัดส่งดราฟต์'],
  ['platforms', 'แพลตฟอร์ม'], ['scope', 'รายละเอียดงาน']] as const;
export const isFilled = (value: string | string[] | undefined) => !!(typeof value === 'string' ? value.trim() : value?.length);
export function filled(part: (typeof parts)[number], data: BriefData) {
  const keys = part.groups.flatMap((group) => group.fields.map((field) => field.key));
  return { done: keys.filter((key) => isFilled(data[key])).length, all: keys.length };
}
/** How a brief reads once written: the facts first, then what to say, shoot and post. Products and scenes have their own layout. */
export const sheet = {
  facts: ['draft_due', 'post_at', 'platforms', 'scope', 'clip_length'], focus: ['focus'],
  look: parts[2].groups.flatMap((group) => group.fields.map((field) => field.key)),
  post: ['caption', 'hashtags', 'brand_account', 'sales_channel', 'asset_links'], pay: ['budget', 'credit_term'],
};
export const fieldLabel = (key: string) => parts.flatMap((part) => part.groups.flatMap((group) => group.fields)).find((field) => field.key === key)?.label ?? key;

/** What someone else changed since this page last looked, leaving out what is being typed here. */
export const changedKeys = (before: BriefData, after: BriefData, typing: BriefData) => [...new Set([...Object.keys(before), ...Object.keys(after)])]
  .filter((key) => !(key in typing) && JSON.stringify(before[key]) !== JSON.stringify(after[key]));

/** The fields where a proposal still says something else than the brief. An empty field equals one never filled. */
export const openChanges = (data: BriefData, proposal: BriefData = {}) => Object.keys(proposal)
  .filter((key) => JSON.stringify(proposal[key]) !== JSON.stringify(data[key] ?? (Array.isArray(proposal[key]) ? [] : '')));

/** What the AI may write; the server's brief_drafts.AI_FIELDS decides. Dates, money, product facts and links stay with people. */
export const aiFields = ['focus', 'hashtags', 'caption', 'makeup', 'outfit', 'mood', 'location', 'style',
  ...[1, 2, 3, 4, 5].flatMap((n) => ['points', 'hook', 'visual'].map((key) => `scene_${n}_${key}`))];
export const aiEmpty = (data: BriefData) => aiFields.filter((key) => !isFilled(data[key]));
/** What makes the AI's text specific; a brief can be sent without it. */
export const aiFacts = [['product_1_info', 'ข้อมูลสินค้า'], ['product_1_selling', 'จุดขายของสินค้า'], ['clip_length', 'ความยาวคลิป'], ['sales_channel', 'ช่องทางการสั่งซื้อ']] as const;
export const angleText = (angle: Angle) => `${angle.title}\nคนดู: ${angle.audience}\nประโยคเปิด: ${angle.hook}\nสิ่งที่ถ่ายให้เห็น: ${angle.proof}`;
/** Drafted fields that can go in together: nobody wrote in them since the AI was asked, and nothing in them needs checking. */
export const aiUntouched = (data: BriefData, ai: AiDraft) => openChanges(data, ai.fields).filter((key) => (data[key] ?? '') === (ai.before[key] ?? '') && !ai.checks[key]);

/** After a save: keep only what was typed since it was sent. */
export const stillUnsaved = (typing: BriefData, sent: BriefData): BriefData =>
  Object.fromEntries(Object.entries(typing).filter(([key, value]) => !(key in sent) || sent[key] !== value));

/** Once accepted, the job's own step in the calendar says whose turn it is. */
export function briefStep(brief: BriefSummary, viewer: Viewer): Step {
  const { kol, manager, status, item } = brief;
  if (item) return nextStep({ status: item.status, creator: kol, retry: item.ai_retry_at }, viewer);
  if (status === 'accepted') return { turn: 'done', text: 'รับงานแล้ว' };
  if (status === 'sent') return kol === viewer.username ? { turn: 'me', text: 'อ่านบรีฟ แล้วตอบรับ' } : { turn: 'wait', text: `รอ ${kol} ตอบรับ` };
  if (manager !== viewer.username) return { turn: 'wait', text: `รอ ${manager} ${status === 'draft' ? 'ส่งบรีฟ' : 'แก้บรีฟ'}` };
  return { turn: 'me', text: status === 'draft' ? 'เขียนบรีฟให้ครบ แล้วส่ง' : `แก้ตามที่ ${kol} ขอ แล้วส่งใหม่` };
}
export const briefStage = (brief: BriefSummary) => brief.item ? stageOf(brief.item.status) : 0;

export function momentLabel(value: string) {
  const parsed = new Date(`${value}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(parsed);
}
