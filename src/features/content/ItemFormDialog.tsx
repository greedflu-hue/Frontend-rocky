import { useEffect, useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import { CharCount } from '../../components/CharCount';
import { Select } from '../../components/Select';
import { currentMonth, formats, missingFields, pillars, platformList, today, type ContentItem } from './content';
import { useTyping } from './typing';

export type ItemInput = {
  plan_date: string; pillar: string; platforms: string[]; format: string; concept_name: string; caption: string;
  hashtags: string; storyboard: string; remarks: string; ads: boolean; ad_budget: number | null;
};

/** The budget stays as typed until it is saved. */
type Typed = Omit<ItemInput, 'ad_budget'> & { ad_budget: string };

export function ItemFormDialog({ item, date, month, who, busy, error, onClose, onSave }: {
  item?: ContentItem; date?: string; month: string; who: string; busy: boolean; error: string; onClose: () => void; onSave: (input: ItemInput) => Promise<boolean>;
}) {
  const { value, unsaved, restored, set, forget } = useTyping<Typed>(`${who}:${item?.id ?? 'new'}`, {
    plan_date: item?.plan_date ?? date ?? (month === currentMonth() ? today() : `${month}-01`),
    pillar: item?.pillar ?? '', platforms: item?.platforms ?? [], format: item?.format ?? '', concept_name: item?.concept_name ?? '',
    caption: item?.caption ?? '', hashtags: item?.hashtags ?? '', storyboard: item?.storyboard ?? '', remarks: item?.remarks ?? '',
    ads: item?.ads ?? false, ad_budget: String(item?.ad_budget ?? ''),
  });
  const { pillar, platforms, format, caption, storyboard, ads } = value;
  const [problem, setProblem] = useState('');
  const [missing] = useState(() => item ? missingFields({ ...value, ad_budget: value.ad_budget ? Number(value.ad_budget) : null }) : []);
  useEffect(() => { if (missing.length) document.getElementById(missing[0].field)?.focus(); }, [missing]);

  async function save() {
    const budget = value.ad_budget.trim();
    if (!value.plan_date) return setProblem('เลือกวันที่โพสต์');
    if (ads && budget && !(Number(budget) >= 0)) return setProblem('งบ Ads ต้องเป็นตัวเลข');
    setProblem('');
    if (await onSave({
      ...value, concept_name: value.concept_name.trim(), caption: caption.trim(), hashtags: value.hashtags.trim(),
      storyboard: storyboard.trim(), remarks: value.remarks.trim(), ad_budget: ads && budget ? Number(budget) : null,
    })) forget();
  }

  return <FormDialog title={item ? 'แก้ไขงาน' : 'เพิ่มงานในปฏิทิน'} submitLabel="บันทึกร่าง" busyLabel="กำลังบันทึก…"
    busy={busy} unsaved={unsaved} onClose={() => { forget(); onClose(); }} onSubmit={() => void save()}>
    {restored && <p className="content-kept" role="status">คืนข้อความที่พิมพ์ค้างไว้ให้แล้ว ยังไม่ได้บันทึก
      <button type="button" className="link-button" onClick={forget}>{item ? 'ใช้ฉบับที่บันทึกไว้แทน' : 'เริ่มใหม่'}</button></p>}
    {missing.length > 0 && <p className="content-missing">ช่องที่ยังขาด: <b>{missing.map(({ label }) => label).join(', ')}</b></p>}
    <div className="sv-form__field"><label htmlFor="content-name">ชื่องาน (concept)</label>
      <input id="content-name" name="concept_name" className="input" maxLength={200} value={value.concept_name} onChange={(event) => set({ concept_name: event.target.value })} placeholder="เช่น ลิปติดทนทั้งวันทำงาน" /></div>
    <div className="sv-form__field"><label htmlFor="content-date">วันที่โพสต์</label>
      <input id="content-date" name="plan_date" type="date" className="input" value={value.plan_date} onChange={(event) => set({ plan_date: event.target.value })} /></div>
    <fieldset className="sv-form__field content-platforms"><legend>แพลตฟอร์ม (เลือกได้มากกว่า 1 ข้อ)</legend>
      {platformList.map((name) => <label key={name}><input id={`content-platform-${name}`} type="checkbox" checked={platforms.includes(name)}
        onChange={(event) => set({ platforms: event.target.checked ? [...platforms, name] : platforms.filter((entry) => entry !== name) })} />{name}</label>)}</fieldset>
    <details className="content-more" open={!!item}><summary>รายละเอียด concept<small>{item ? 'ต้องครบก่อนส่งตรวจ' : 'กรอกทีหลังได้ ต้องครบก่อนส่งตรวจ'}</small></summary>
    <div className="content-pair"><div className="sv-form__field"><label htmlFor="content-pillar">Content Pillar</label>
      <Select id="content-pillar" value={pillar} onChange={(event) => set({ pillar: event.target.value })}>
        <option value="">เลือก 1 ข้อ</option>{pillars.map((name) => <option key={name} value={name}>{name}</option>)}</Select></div>
    <div className="sv-form__field"><label htmlFor="content-format">Format</label>
      <Select id="content-format" value={format} onChange={(event) => set({ format: event.target.value })}>
        <option value="">เลือก 1 ข้อ</option>{formats.map((name) => <option key={name} value={name}>{name}</option>)}</Select></div></div>
    <div className="sv-form__field"><label htmlFor="content-caption">แคปชัน</label>
      <textarea id="content-caption" className="textarea" rows={3} maxLength={5000} value={caption} onChange={(event) => set({ caption: event.target.value })} />
      <CharCount value={caption} max={5000} /></div>
    <div className="sv-form__field"><label htmlFor="content-hashtags">แฮชแท็ก</label>
      <input id="content-hashtags" name="hashtags" className="input" maxLength={500} value={value.hashtags} onChange={(event) => set({ hashtags: event.target.value })} placeholder="#shugar #ของดีบอกต่อ" /></div>
    <div className="sv-form__field"><label htmlFor="content-story">Story Board (พิมพ์เป็นข้อความ)</label>
      <textarea id="content-story" className="textarea" rows={5} maxLength={8000} value={storyboard} onChange={(event) => set({ storyboard: event.target.value })} />
      <CharCount value={storyboard} max={8000} /></div></details>
    <details className="content-more" open={!!item && (!!item.remarks || item.ads)}><summary>หมายเหตุและ Ads<small>ไม่บังคับ</small></summary>
    <div className="sv-form__field"><label htmlFor="content-remarks">Remarks</label>
      <input id="content-remarks" name="remarks" className="input" maxLength={2000} value={value.remarks} onChange={(event) => set({ remarks: event.target.value })} /></div>
    <div className="sv-form__field content-ads"><label><input type="checkbox" checked={ads} onChange={(event) => set({ ads: event.target.checked })} />ยิง Ads</label>
      {ads && <><label htmlFor="content-budget">งบ Ads (บาท)</label>
        <input id="content-budget" name="ad_budget" inputMode="decimal" className="input" value={value.ad_budget} onChange={(event) => set({ ad_budget: event.target.value })} /></>}</div></details>
    {(problem || error) && <p role="alert" className="content-error">{problem || error}</p>}
  </FormDialog>;
}
