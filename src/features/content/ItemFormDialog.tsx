import { useEffect, useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import { CharCount } from '../../components/CharCount';
import { Select } from '../../components/Select';
import { currentMonth, formats, missingFields, pillars, platformList, today, type ContentItem } from './content';

export type ItemInput = {
  plan_date: string; pillar: string; platforms: string[]; format: string; concept_name: string; caption: string;
  hashtags: string; storyboard: string; remarks: string; ads: boolean; ad_budget: number | null;
};

const text = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? '').trim();

export function ItemFormDialog({ item, date, month, busy, error, onClose, onSave }: {
  item?: ContentItem; date?: string; month: string; busy: boolean; error: string; onClose: () => void; onSave: (input: ItemInput) => void;
}) {
  const [pillar, setPillar] = useState(item?.pillar ?? '');
  const [format, setFormat] = useState(item?.format ?? '');
  const [platforms, setPlatforms] = useState<string[]>(item?.platforms ?? []);
  const [ads, setAds] = useState(item?.ads ?? false);
  const [caption, setCaption] = useState(item?.caption ?? '');
  const [storyboard, setStoryboard] = useState(item?.storyboard ?? '');
  const [problem, setProblem] = useState('');
  const [missing] = useState(() => item ? missingFields(item) : []);
  useEffect(() => { if (missing.length) document.getElementById(missing[0].field)?.focus(); }, [missing]);

  function save(form: HTMLFormElement) {
    const planDate = text(form, 'plan_date');
    const budget = text(form, 'ad_budget');
    if (!planDate) return setProblem('เลือกวันที่โพสต์');
    if (ads && budget && !(Number(budget) >= 0)) return setProblem('งบ Ads ต้องเป็นตัวเลข');
    setProblem('');
    onSave({
      plan_date: planDate, pillar, platforms, format, concept_name: text(form, 'concept_name'), caption: caption.trim(),
      hashtags: text(form, 'hashtags'), storyboard: storyboard.trim(), remarks: text(form, 'remarks'),
      ads, ad_budget: ads && budget ? Number(budget) : null,
    });
  }

  return <FormDialog title={item ? 'แก้ไขงาน' : 'เพิ่มงานในปฏิทิน'} submitLabel="บันทึกร่าง" busyLabel="กำลังบันทึก…"
    busy={busy} onClose={onClose} onSubmit={save}>
    {missing.length > 0 && <p className="content-missing">ช่องที่ยังขาด: <b>{missing.map(({ label }) => label).join(', ')}</b></p>}
    <div className="sv-form__field"><label htmlFor="content-name">ชื่องาน (concept)</label>
      <input id="content-name" name="concept_name" className="input" maxLength={200} defaultValue={item?.concept_name} placeholder="เช่น ลิปติดทนทั้งวันทำงาน" /></div>
    <div className="sv-form__field"><label htmlFor="content-date">วันที่โพสต์</label>
      <input id="content-date" name="plan_date" type="date" className="input" defaultValue={item?.plan_date ?? date ?? (month === currentMonth() ? today() : `${month}-01`)} /></div>
    <fieldset className="sv-form__field content-platforms"><legend>แพลตฟอร์ม (เลือกได้มากกว่า 1 ข้อ)</legend>
      {platformList.map((name) => <label key={name}><input id={`content-platform-${name}`} type="checkbox" checked={platforms.includes(name)}
        onChange={(event) => setPlatforms(event.target.checked ? [...platforms, name] : platforms.filter((entry) => entry !== name))} />{name}</label>)}</fieldset>
    <details className="content-more" open={!!item}><summary>รายละเอียด concept<small>{item ? 'ต้องครบก่อนส่งตรวจ' : 'กรอกทีหลังได้ ต้องครบก่อนส่งตรวจ'}</small></summary>
    <div className="content-pair"><div className="sv-form__field"><label htmlFor="content-pillar">Content Pillar</label>
      <Select id="content-pillar" value={pillar} onChange={(event) => setPillar(event.target.value)}>
        <option value="">เลือก 1 ข้อ</option>{pillars.map((name) => <option key={name} value={name}>{name}</option>)}</Select></div>
    <div className="sv-form__field"><label htmlFor="content-format">Format</label>
      <Select id="content-format" value={format} onChange={(event) => setFormat(event.target.value)}>
        <option value="">เลือก 1 ข้อ</option>{formats.map((name) => <option key={name} value={name}>{name}</option>)}</Select></div></div>
    <div className="sv-form__field"><label htmlFor="content-caption">แคปชัน</label>
      <textarea id="content-caption" className="textarea" rows={3} maxLength={5000} value={caption} onChange={(event) => setCaption(event.target.value)} />
      <CharCount value={caption} max={5000} /></div>
    <div className="sv-form__field"><label htmlFor="content-hashtags">แฮชแท็ก</label>
      <input id="content-hashtags" name="hashtags" className="input" maxLength={500} defaultValue={item?.hashtags} placeholder="#shugar #ของดีบอกต่อ" /></div>
    <div className="sv-form__field"><label htmlFor="content-story">Story Board (พิมพ์เป็นข้อความ)</label>
      <textarea id="content-story" className="textarea" rows={5} maxLength={8000} value={storyboard} onChange={(event) => setStoryboard(event.target.value)} />
      <CharCount value={storyboard} max={8000} /></div></details>
    <details className="content-more" open={!!item && (!!item.remarks || item.ads)}><summary>หมายเหตุและ Ads<small>ไม่บังคับ</small></summary>
    <div className="sv-form__field"><label htmlFor="content-remarks">Remarks</label>
      <input id="content-remarks" name="remarks" className="input" maxLength={2000} defaultValue={item?.remarks} /></div>
    <div className="sv-form__field content-ads"><label><input type="checkbox" checked={ads} onChange={(event) => setAds(event.target.checked)} />ยิง Ads</label>
      {ads && <><label htmlFor="content-budget">งบ Ads (บาท)</label>
        <input id="content-budget" name="ad_budget" inputMode="decimal" className="input" defaultValue={item?.ad_budget ?? ''} /></>}</div></details>
    {(problem || error) && <p role="alert" className="content-error">{problem || error}</p>}
  </FormDialog>;
}
