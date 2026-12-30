import { nextStep, stageOf, type ContentStatus, type Step, type Viewer } from '../content/content';

export type BriefStatus = 'draft' | 'sent' | 'accepted';
export type BriefData = { platforms?: string[] } & { [key: string]: string | string[] | undefined };
export type BriefSummary = {
  id: number; kol: string; kol_url: string; manager: string; status: BriefStatus; campaign: string; main_product: string; brands: string[]; platforms: string[];
  post_at: string; draft_due: string; item: { id: number; month: string; status: ContentStatus; ai_retry_at?: string | null } | null;
};
export type Angle = Record<'title' | 'audience' | 'hook' | 'proof' | 'why', string> & { fit?: string }; // `fit`: why it suits the KOL's channel
/** What the KOL's channel shows. `closed`: that site lets nobody read it. `style`: how the KOL comes across on camera, one "topic: words" a line. */
export type Channel = { message: string; style: string; style_edited: boolean; can_watch: boolean; watching: boolean; watch_failed: boolean } & ({ status: 'closed' | 'failed' }
  | { status: 'ready'; read: number; counted: 'views' | 'likes'; usual: number; seconds: number | null; best: { text: string; url: string; views: number | null; likes: number | null }[] });
/** The topic and the words of each line; a line someone wrote without a topic has none. */
export function styleLines(style: string): [string, string][] {
  return style.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const at = line.indexOf(':');
    return at > 0 && at <= 40 && line.slice(at + 1).trim() ? [line.slice(0, at).trim(), line.slice(at + 1).trim()] : ['', line];
  });
}
export type AiDraft = {
  angles: Angle[]; angle_checks?: string[][]; angle?: string; direction: string; checks: Record<string, string[]>;
  status: 'queued' | 'running' | 'complete' | 'failed'; asked: string[]; fields: Record<string, string>; before: Record<string, string>; missing: string[]; message: string;
  used?: string[] | null; // the fields it was written into; null until that has happened
  earlier?: Record<string, { text: string; before: string }>; // what earlier requests wrote that was still there when this one was made
};
export type Brief = BriefSummary & {
  ai?: AiDraft | null;
  channel?: Channel | null; // null until it is read, and again once that is a week old
  images: BriefImage[]; share_key: string; // the key in the KOL's link; empty while there is none
  data: BriefData; tag: string; version: number; updated_at: string; updated_by: string | null;
  refused?: Refused; // the answer to a save: what was not taken, and why
  messages: { id: number; author: string; text: string; created_at: string }[];
};
/** `slot`: the product or scene it goes with, as the fields of that begin: "product_1", "scene_3". */
export type BriefImage = { id: number; slot: string };
/** What the KOL's link answers. */
export type SharedBrief = { kol: string; updated_at: string; data: BriefData; images: BriefImage[] };
export type Refused = Record<string, string>;
export type BriefList = { briefs: BriefSummary[] };

type Field = { key: string; label: string; max?: number; rows?: number; hint?: string; type?: 'moment' | 'platforms'; suggestions?: string[] };
/** `more`: useful but seldom needed, so it stays folded until it holds something; `quiet` stays folded even then.
 *  `product`: the product slot that can be picked from Our Brand here. `second`: only there once a second product is added.
 *  `ai`: the AI's box comes after this group. `across`: how many short fields share a row where there is room; otherwise 2. */
type Group = { title: string; across?: 3 | 4; more?: boolean; quiet?: boolean; product?: number; second?: boolean; ai?: boolean; fields: Field[] };

const product = (n: number): Group => ({ title: n > 1 ? `รายละเอียดสินค้าที่ ${n}` : 'รายละเอียดสินค้า', more: true, quiet: true, second: n > 1, fields: [
  { key: `product_${n}_brand`, label: 'แบรนด์', max: 100 }, { key: `product_${n}_name`, label: 'ชื่อสินค้า', max: 200 },
  { key: `product_${n}_price`, label: 'ราคา', max: 50 }, { key: `product_${n}_info`, label: 'ข้อมูลสินค้า', max: 2000, rows: 4 },
  { key: `product_${n}_selling`, label: 'จุดขายของสินค้า', max: 2000, rows: 4 }, { key: `product_${n}_link`, label: 'ลิงก์สินค้าหรือรูป', max: 500 },
] });
const scene = (title: string, index: number): Group => ({ title: `Scene ${String(index + 1).padStart(2, '0')}: ${title}`, more: index > 0, fields: [
  { key: `scene_${index + 1}_points`, label: 'ประเด็นที่อยากให้พูด', max: 500, rows: 3 }, { key: `scene_${index + 1}_hook`, label: 'ตัวอย่าง Hook', max: 500, rows: 2 },
  { key: `scene_${index + 1}_visual`, label: 'ภาพที่ต้องการ (Visual)', max: 500, rows: 2 }, { key: `scene_${index + 1}_ref`, label: 'Reference', max: 500, rows: 1 },
] });

export const productGroups = [product(1), product(2)];
export const sceneGroups = ['เปิด Hook 3 วินาทีแรก', 'ประเด็นสำคัญที่ต้องพูดถึง', 'ข้อมูลสินค้า', 'จุดขายและประสบการณ์ใช้งาน', 'ปิดคลิป & ช่องทางการขาย'].map(scene);

/** The parts of the Standard Guideline KOL Brief. All that has to be filled in comes before the AI's box: it is what the AI works from. The keys and limits match briefs.py. */
export const parts: { title: string; hint: string; groups: Group[] }[] = [
  { title: 'ภาพรวม', hint: 'ช่องที่เขียนว่า ต้องมี ต้องกรอกให้ครบก่อนส่ง ที่เหลือใส่ทีหลังได้', groups: [
    { title: 'ข้อมูลเบื้องต้น', fields: [{ key: 'kol_url', label: 'ลิงก์โปรไฟล์ KOL', max: 300, hint: 'https://www.tiktok.com/@ชื่อ' }, { key: 'campaign', label: 'แคมเปญ', max: 150 }] },
    { title: 'สินค้า', across: 3, product: 1, fields: [{ key: 'main_product', label: 'สินค้าหลัก', max: 200 }] },
    productGroups[0], { title: 'สินค้าที่ 2', product: 2, second: true, fields: [] }, productGroups[1],
    { title: 'ไทม์ไลน์', fields: [{ key: 'draft_due', label: 'วันนัดส่งดราฟต์', type: 'moment' }, { key: 'post_at', label: 'วันและเวลาโพสต์', type: 'moment' },
      { key: 'platforms', label: 'แพลตฟอร์ม', type: 'platforms' }] },
    { title: 'รายละเอียดงานและค่าใช้จ่าย', across: 4, ai: true, fields: [{ key: 'scope', label: 'งานที่ต้องส่ง', max: 500, rows: 1, hint: '1 TikTok video + 1 IG Story' }, { key: 'clip_length', label: 'ความยาวคลิป', max: 50, hint: '30–60 วินาที' }, { key: 'sales_channel', label: 'ช่องทางการสั่งซื้อ', max: 500 },
      { key: 'budget', label: 'บัดเจท', max: 100, hint: '5,000 บาท' }, { key: 'credit_term', label: 'Credit term', max: 200, hint: '30 วัน หรือจ่ายทันที' }] },
    { title: 'สิ่งที่ต้องการเน้นเป็นพิเศษ', more: true, fields: [{ key: 'focus', label: 'สิ่งที่ต้องเน้น', max: 2000, rows: 3 },
      { key: 'asset_links', label: 'ลิงก์รูปภาพและโลโก้', max: 1000 }] },
    { title: 'แฮชแท็กและแคปชัน', more: true, fields: [{ key: 'brand_account', label: 'Brand Account', max: 100, hint: '@' }, { key: 'hashtags', label: 'แฮชแท็ก', max: 500, hint: '#Brand #Campaign' },
      { key: 'caption', label: 'แคปชัน', max: 5000, rows: 3 }] },
  ] },
  { title: 'ตัวอย่างที่ต้องการ', hint: 'ช่วยให้เห็นภาพเดียวกันก่อนถ่าย ข้ามได้ถ้ายังไม่มี', groups: [
    { title: 'การแต่งหน้าและแต่งตัว', fields: [{ key: 'makeup', label: 'การแต่งหน้า', max: 500, rows: 2 }, { key: 'outfit', label: 'การแต่งกาย', max: 500, rows: 2 }] },
    { title: 'Mood & Tone', fields: [{ key: 'mood', label: 'โทนภาพ', max: 300, suggestions: ['สว่าง', 'สะอาด', 'ไลฟ์สไตล์', 'เรียบหรู'] }, { key: 'location', label: 'สถานที่หรือแสง', max: 300 }] },
    { title: 'สไตล์ที่ต้องการ', fields: [{ key: 'style', label: 'รูปแบบคลิป', max: 300, suggestions: ['รีวิว', 'รูทีน', 'แก้ปัญหา', 'แกะกล่อง'] }] },
    { title: 'Ref', fields: [{ key: 'ref_links', label: 'ลิงก์คลิปหรือรูปตัวอย่าง (บรรทัดละ 1 ลิงก์)', max: 2000, rows: 4 }] },
  ] },
  { title: 'Story Board', hint: 'เริ่มจากฉากเปิดก่อน ฉากอื่นเพิ่มเท่าที่ต้องใช้', groups: sceneGroups },
];

/** What a brief needs before it can be sent; the server's briefs.REQUIRED decides. All of it is in the first part. */
export const needed = [['kol_url', 'ลิงก์โปรไฟล์ KOL'], ['campaign', 'แคมเปญ'], ['main_product', 'สินค้าหลัก'], ['post_at', 'วันและเวลาโพสต์'], ['draft_due', 'วันนัดส่งดราฟต์'],
  ['platforms', 'แพลตฟอร์ม'], ['scope', 'รายละเอียดงาน'], ['budget', 'บัดเจท'], ['credit_term', 'Credit term']] as const;
/** What keeps a draft from its last step, where it is sent. */
export const holdsBack = (data: BriefData) => needed.map(([key]) => key).filter((key) => !isFilled(data[key]));
/** The server refuses these dates when the brief is sent; said while they are typed. */
export const datesClash = (data: BriefData) => isFilled(data.draft_due) && isFilled(data.post_at) && data.draft_due! >= data.post_at! ? 'วันนัดส่งดราฟต์ต้องมาก่อนวันโพสต์' : '';
/** The second product, all of it: a brief shows it once any of this is filled in. */
export const secondProduct = productGroups[1].fields.map((field) => field.key);
export const isFilled = (value: string | string[] | undefined) => !!(typeof value === 'string' ? value.trim() : value?.length);
export function filled(part: (typeof parts)[number], data: BriefData) {
  const keys = part.groups.flatMap((group) => group.fields.map((field) => field.key));
  return { done: keys.filter((key) => isFilled(data[key])).length, all: keys.length };
}
/** How a brief reads once written: the facts first, then what to say, shoot and post. Products and scenes have their own layout. */
export const sheet = {
  facts: ['draft_due', 'post_at', 'platforms', 'scope', 'clip_length'], focus: ['focus'],
  look: parts[1].groups.flatMap((group) => group.fields.map((field) => field.key)),
  post: ['caption', 'hashtags', 'brand_account', 'sales_channel', 'asset_links'], pay: ['budget', 'credit_term'],
};
/** The name of the PDF file, without what a file name cannot hold. */
export const pdfName = (campaign: string, kol: string) => ['Brief', campaign, kol].map((part) => part.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()).filter(Boolean).join(' - ');
export const fieldLabel = (key: string) => parts.flatMap((part) => part.groups.flatMap((group) => group.fields)).find((field) => field.key === key)?.label ?? key;

/** How many pictures a product or scene takes; the server's brief_share.MAX_PER_SLOT decides. */
export const MAX_IMAGES = 3;
export const slotOf = (keys: readonly string[]) => keys[0]?.match(/^(product|scene)_\d/)?.[0] ?? '';
export const imageLabel = (slot: string) => slot.startsWith('product') ? 'ภาพสินค้า' : 'ภาพตัวอย่าง';

export type KolPart = { title: string; lines: [label: string, text: string][]; images: BriefImage[] };
/** The brief as the KOL gets it, by chat, link or PDF: all of it but the money, which is agreed with the KOL apart. */
export function forKol(data: BriefData, images: BriefImage[] = []): KolPart[] {
  const part = (title: string, keys: readonly string[]): KolPart => ({ title, images: images.filter((image) => image.slot === slotOf(keys)), lines: keys.filter((key) => isFilled(data[key])).map((key): [string, string] => {
    const value = data[key]!;
    return [fieldLabel(key).replace(/ \(บรรทัดละ.*\)$/, ''), Array.isArray(value) ? value.join(' · ') : key === 'draft_due' || key === 'post_at' ? momentLabel(value) : value.trim()];
  }) });
  const holds = (entry: KolPart) => entry.lines.length + entry.images.length > 0;
  const groups = (list: Group[]) => list.map((group) => part(group.title, group.fields.map((field) => field.key))).filter(holds);
  const products = groups(productGroups);
  return [
    part('รายละเอียดงาน', [...sheet.facts, ...(data.main_product === data.product_1_name ? [] : ['main_product']), ...sheet.focus]),
    ...products.map((entry, index) => ({ ...entry, title: products.length > 1 ? `สินค้า ${index + 1}` : 'สินค้า' })),
    // Numbered as they are left, like the storyboard in the calendar: a skipped scene must not look forgotten.
    ...groups(sceneGroups).map((entry, index) => ({ ...entry, title: entry.title.replace(/\d+/, String(index + 1).padStart(2, '0')) })),
    part('ตัวอย่างที่ต้องการ', sheet.look), part('ตอนโพสต์', sheet.post),
  ].filter(holds);
}
export const kolText = (title: string, kol: string, data: BriefData, images: BriefImage[] = []) => [`บรีฟ ${title}\nKOL ${kol}`, ...forKol(data, images).map((part) =>
  [`■ ${part.title}`, ...part.lines.map(([label, text]) => `${label}:${text.includes('\n') ? '\n' : ' '}${text}`),
    ...(part.images.length ? [`${imageLabel(part.images[0].slot)}: ${part.images.length} ภาพ ดูในลิงก์หรือ PDF`] : [])].join('\n'))].join('\n\n');

/** The same on paper and on the KOL's own page: what they look for first stands in a box on top, the rest follows. */
export function kolPaper(data: BriefData, images: BriefImage[]) {
  const glance = ['draft_due', 'post_at', 'platforms', 'clip_length'].map(fieldLabel), parts = forKol(data, images);
  return { first: parts.flatMap(({ lines }) => lines.filter(([name]) => glance.includes(name))),
    rest: parts.map((part) => ({ ...part, lines: part.lines.filter(([name]) => !glance.includes(name)) })).filter(({ lines, images: own }) => lines.length + own.length > 0) };
}
export const isScene = (part?: { title: string }) => !!part?.title.startsWith('Scene ');

/** What someone else changed since this page last looked, leaving out what is being typed here. */
export const changedKeys = (before: BriefData, after: BriefData, typing: BriefData) => [...new Set([...Object.keys(before), ...Object.keys(after)])]
  .filter((key) => !(key in typing) && JSON.stringify(before[key]) !== JSON.stringify(after[key]));

/** The fields where an AI draft still says something else than the brief. An empty field equals one never filled. */
export const openChanges = (data: BriefData, proposal: BriefData = {}) => Object.keys(proposal)
  .filter((key) => JSON.stringify(proposal[key]) !== JSON.stringify(data[key] ?? (Array.isArray(proposal[key]) ? [] : '')));

/** What the AI may write; the server's brief_drafts.AI_FIELDS decides. Dates, money, product facts and links stay with people. */
export const aiFields = ['focus', 'hashtags', 'caption', 'makeup', 'outfit', 'mood', 'location', 'style',
  ...[1, 2, 3, 4, 5].flatMap((n) => ['points', 'hook', 'visual'].map((key) => `scene_${n}_${key}`))];
export const aiEmpty = (data: BriefData) => aiFields.filter((key) => !isFilled(data[key]));
/** What makes the AI's text specific; a brief can be sent without it. */
export const aiFacts = [['product_1_info', 'ข้อมูลสินค้า'], ['product_1_selling', 'จุดขายของสินค้า'], ['clip_length', 'ความยาวคลิป'], ['sales_channel', 'ช่องทางการสั่งซื้อ']] as const;
export const angleText = (angle: Angle) => `${angle.title}\nคนดู: ${angle.audience}\nประโยคเปิด: ${angle.hook}\nสิ่งที่ถ่ายให้เห็น: ${angle.proof}`;
/** The AI's text that nobody has changed since it went in, so it can still be undone. */
export const aiWritten = (data: BriefData, ai: AiDraft) => [...new Set([...(ai.used ?? []).filter((key) => data[key] === ai.fields[key]),
  ...Object.entries(ai.earlier ?? {}).filter(([key, { text }]) => data[key] === text).map(([key]) => key)])];
/** What a field goes back to: one step for a single field, all the way to before the AI when everything is undone. */
export function aiBefore(data: BriefData, ai: AiDraft, key: string, all = false): string {
  const last = !!ai.used?.includes(key) && data[key] === ai.fields[key], earlier = ai.earlier?.[key]?.before;
  return (last && !all ? ai.before[key] : earlier ?? ai.before[key]) ?? '';
}
/** Drafts that did not go in by themselves, because someone wrote there while the AI was busy. */
export const aiOffered = (data: BriefData, ai: AiDraft) => openChanges(data, ai.fields).filter((key) => !ai.used?.includes(key));

/** What is worth sending: nothing while all of it was refused before and has not changed, everything once any of it has. */
export const worthSending = (typing: BriefData, refused: BriefData): BriefData =>
  Object.keys(typing).every((key) => key in refused && refused[key] === typing[key]) ? {} : typing;
/** After a save: keep only what was typed since it was sent. */
export const stillUnsaved = (typing: BriefData, sent: BriefData): BriefData =>
  Object.fromEntries(Object.entries(typing).filter(([key, value]) => !(key in sent) || sent[key] !== value));

/** Once accepted, the job's own step in the calendar says whose turn it is. */
export function briefStep(brief: BriefSummary, viewer: Viewer): Step {
  const { kol, manager, status, item } = brief;
  if (item) return nextStep({ status: item.status, creator: manager, retry: item.ai_retry_at }, viewer);
  if (status === 'accepted') return { turn: 'done', text: 'รับงานแล้ว' };
  if (status === 'sent') return { turn: 'wait', text: `รอ ${kol} ตอบรับ` };
  return manager === viewer.username ? { turn: 'me', text: 'เขียนบรีฟให้ครบ แล้วส่ง' } : { turn: 'wait', text: `รอ ${manager} ส่งบรีฟ` };
}
export const briefStage = (brief: BriefSummary) => brief.item ? stageOf(brief.item.status) : 0;

/** What the list is narrowed to; '' takes everything. */
export type BriefFilter = { brand: string; kol: string };
/** The choice for briefs that name no brand yet. No brand can be called this: the API trims what is typed. */
export const noBrand = ' ';
const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
/** Every brand and KOL in the list once, in order, however each brief spells it. */
export function filterChoices(briefs: BriefSummary[]) {
  const once = (names: string[]) => names.filter((name, index) => name && names.findIndex((other) => same(other, name)) === index).sort((a, b) => a.localeCompare(b, 'th'));
  return { brands: once(briefs.flatMap((brief) => brief.brands)), kols: once(briefs.map((brief) => brief.kol)), unbranded: briefs.some((brief) => !brief.brands.length) };
}
export const inFilter = (brief: BriefSummary, { brand, kol }: BriefFilter) =>
  (!brand || (brand === noBrand ? !brief.brands.length : brief.brands.some((name) => same(name, brand)))) && (!kol || same(brief.kol, kol));

export function momentLabel(value: string) {
  const parsed = new Date(`${value}:00+07:00`);
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(parsed);
}
