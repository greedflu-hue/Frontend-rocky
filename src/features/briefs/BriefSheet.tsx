import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Copy } from 'lucide-react';
import { LinkedText } from '../../components/LinkedText';
import { dueLabel } from '../content/content';
import { fieldLabel, imageLabel, isFilled, momentLabel, productGroups, sceneGroups, sheet, slotOf, type BriefData, type BriefImage } from './brief';
import { Pictures } from './BriefImages';

/** One line that opens into its details. It also opens by itself when someone else has just changed something inside. */
function Row({ label, glance, all, marked, children }: { label: ReactNode; glance: string; all: boolean; marked: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(all);
  useEffect(() => setOpen(all), [all]);
  useEffect(() => { if (marked) setOpen(true); }, [marked]);
  return <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} data-marked={marked || undefined}>
    <summary><small>{label}</small><b>{glance}</b><ChevronDown size={20} aria-hidden="true" /></summary>
    <dl>{children}</dl></details>;
}

/** The brief at a glance: the days, the story in one line per scene, and everything else as one line each. Whoever wants more opens that line. */
export function BriefSheet({ data, images, src, marked, onCopy }: { data: BriefData; images: BriefImage[]; src: (image: BriefImage) => string; marked: string[]; onCopy: (text: string, label: string) => void }) {
  const [all, setAll] = useState(false);
  const text = (key: string) => { const value = data[key]; return Array.isArray(value) ? value.join(' · ') : value?.trim() ?? ''; };
  const here = (key: string) => isFilled(data[key]) || marked.includes(key); // a field just emptied stays until its highlight ends
  const mark = (key: string) => marked.includes(key) || undefined;
  const line = (key: string, label = fieldLabel(key)) => here(key) && <div key={key} className="brief-field" data-marked={mark(key)}><dt>{label}
    {(key === 'caption' || key === 'hashtags') && text(key) && <button type="button" className="link-button" aria-label={`คัดลอก${label}`} onClick={() => onCopy(text(key), label)}><Copy size={16} aria-hidden="true" />คัดลอก</button>}</dt>
    <dd>{text(key) ? <LinkedText text={text(key)} /> : <span className="brief-none">ลบออกแล้ว</span>}</dd></div>;
  const shots = (keys: readonly string[]) => images.filter((image) => image.slot === slotOf(keys));
  const shown = (keys: readonly string[]) => keys.some(here) || shots(keys).length > 0;
  /** The first of these fields that holds something is what the closed line says. */
  const row = (label: ReactNode, keys: readonly string[], glance: string, key: string) => { const own = shots(keys), name = own.length ? imageLabel(own[0].slot) : ''; return shown(keys)
    && <Row key={key} label={label} glance={glance || keys.map(text).find(Boolean) || (own.length ? `${name} ${own.length} ภาพ` : 'ลบออกแล้ว')} all={all} marked={keys.some((entry) => marked.includes(entry))}>{keys.map((entry) => line(entry))}
      {!!own.length && <div className="brief-field"><dt>{name}</dt><dd><Pictures images={own} of={name} src={src} /></dd></div>}</Row>; };
  const join = (...keys: string[]) => keys.map(text).filter(Boolean).join(' · ');
  const keysOf = (groups: typeof sceneGroups) => groups.map((group) => group.fields.map((field) => field.key));
  const products = keysOf(productGroups).filter(shown), scenes = keysOf(sceneGroups).map((keys, index) => ({ keys, n: index + 1, title: sceneGroups[index].title.split(': ')[1] })).filter(({ keys }) => shown(keys));
  const empty = [!products.length && 'ข้อมูลสินค้า', !scenes.length && 'Story Board', !sheet.look.some(here) && 'ตัวอย่างที่ต้องการ', !sheet.post.some(here) && 'แคปชันและแฮชแท็ก', !sheet.pay.some(here) && 'ค่าใช้จ่าย'].filter(Boolean);

  return <div className="brief-sheet">
    <dl className="brief-key">{(['draft_due', 'post_at'] as const).map((key) => <div key={key} data-marked={mark(key)}><dt>{fieldLabel(key)}</dt><dd>{momentLabel(text(key)) || 'ยังไม่กำหนด'}{text(key) && <small>{dueLabel(text(key))}</small>}</dd></div>)}
      <div data-marked={mark('platforms')}><dt>แพลตฟอร์ม</dt><dd>{text('platforms') || 'ยังไม่เลือก'}</dd></div>
      <div data-marked={mark('scope') ?? mark('clip_length')}><dt>งานที่ต้องส่ง</dt><dd>{text('scope') || 'ยังไม่ระบุ'}{text('clip_length') && <small>ยาว {text('clip_length')}</small>}</dd></div></dl>
    {scenes.length > 0 && <section><h2>คลิปนี้เล่าอะไร</h2>
      <div className="brief-glance" data-scenes>{scenes.map(({ keys, n, title }) => row(<><i aria-hidden="true">{n}</i>{title}</>, keys, join(`scene_${n}_hook`), `scene_${n}`))}</div></section>}
    <section><h2>รายละเอียดอื่น</h2><div className="brief-glance">
      {row('สิ่งที่ต้องเน้น', sheet.focus, '', 'focus')}
      {products.length ? products.map((keys, index) => row(products.length > 1 ? `สินค้า ${index + 1}` : 'สินค้า', keys, join(...keys.slice(0, 3)) || (index ? '' : text('main_product')), keys[0])) : row('สินค้า', ['main_product'], '', 'main_product')}
      {row('ตัวอย่างที่ต้องการ', sheet.look, join('style', 'mood'), 'look')}
      {row('ตอนโพสต์', sheet.post, '', 'post')}
      {row('ค่าใช้จ่าย', sheet.pay, join(...sheet.pay), 'pay')}</div></section>
    <button type="button" className="link-button brief-all" onClick={() => setAll(!all)}>{all ? 'ย่อทั้งหมด' : 'เปิดอ่านทุกส่วน'}</button>
    {!!empty.length && <p className="brief-blank">{`ยังว่าง: ${empty.join(', ')} ส่งได้เลยถ้าไม่ต้องใช้`}</p>}
  </div>;
}
