import { Copy } from 'lucide-react';
import { LinkedText } from '../../components/LinkedText';
import { dueLabel } from '../content/content';
import { fieldLabel, isFilled, momentLabel, parts, sheet, type BriefData } from './brief';

/** The brief as something to read and shoot from: the days first, then the products, the story scene by scene, and what to post. */
export function BriefSheet({ data, marked, writer, onCopy }: { data: BriefData; marked: string[]; writer: boolean; onCopy: (text: string, label: string) => void }) {
  const text = (key: string) => { const value = data[key]; return Array.isArray(value) ? value.join(' · ') : value?.trim() ?? ''; };
  const here = (key: string) => isFilled(data[key]) || marked.includes(key); // a field just emptied stays until its highlight ends
  const mark = (key: string) => marked.includes(key) || undefined;
  const line = (key: string, label = fieldLabel(key)) => here(key) && <div key={key} className="brief-field" data-marked={mark(key)}><dt>{label}
    {(key === 'caption' || key === 'hashtags') && text(key) && <button type="button" className="link-button" aria-label={`คัดลอก${label}`} onClick={() => onCopy(text(key), label)}><Copy size={16} aria-hidden="true" />คัดลอก</button>}</dt>
    <dd>{text(key) ? <LinkedText text={text(key)} /> : <span className="brief-none">ลบออกแล้ว</span>}</dd></div>;
  const products = parts[1].groups.map((group, index) => ({ group, id: `product_${index + 1}` })).filter(({ group }) => group.fields.some((field) => here(field.key)));
  const scenes = parts[3].groups.map((group, index) => ({ title: group.title.split(': ')[1], n: index + 1, group })).filter(({ group }) => group.fields.some((field) => here(field.key)));
  const empty = [!products.length && 'ข้อมูลสินค้า', !scenes.length && 'Story Board', !sheet.look.some(here) && 'ตัวอย่างที่ต้องการ', !sheet.post.some(here) && 'แคปชันและแฮชแท็ก', !sheet.pay.some(here) && 'ค่าใช้จ่าย'].filter(Boolean);

  return <div className="brief-sheet">
    <dl className="brief-key">{(['draft_due', 'post_at'] as const).map((key) => <div key={key} data-marked={mark(key)}><dt>{fieldLabel(key)}</dt><dd>{momentLabel(text(key)) || 'ยังไม่กำหนด'}{text(key) && <small>{dueLabel(text(key))}</small>}</dd></div>)}
      <div data-marked={mark('platforms')}><dt>แพลตฟอร์ม</dt><dd>{text('platforms') || 'ยังไม่เลือก'}</dd></div>
      <div data-marked={mark('scope') ?? mark('clip_length')}><dt>งานที่ต้องส่ง</dt><dd>{text('scope') || 'ยังไม่ระบุ'}{text('clip_length') && <small>ยาว {text('clip_length')}</small>}</dd></div></dl>
    {here('focus') && <section className="brief-focus" data-marked={mark('focus')}><h2>สิ่งที่ต้องเน้น</h2><p>{text('focus') ? <LinkedText text={text('focus')} /> : <span className="brief-none">ลบออกแล้ว</span>}</p></section>}
    {(products.length > 0 || here('main_product')) && <section><h2>สินค้า</h2>{products.length ? products.map(({ id }) => <article key={id} className="brief-product">
      <header data-marked={['brand', 'name', 'price'].some((key) => mark(`${id}_${key}`)) || undefined}><h3>{text(`${id}_name`) || text('main_product') || 'ยังไม่ใส่ชื่อสินค้า'}</h3><p>{[text(`${id}_brand`), text(`${id}_price`)].filter(Boolean).join(' · ')}</p></header>
      <dl>{line(`${id}_selling`)}{line(`${id}_info`)}{line(`${id}_link`)}</dl></article>) : <p>{text('main_product')}</p>}</section>}
    {scenes.length > 0 && <section><h2>Story Board</h2><ol className="brief-scenes">{scenes.map(({ title, n }) => <li key={n}><i aria-hidden="true">{n}</i><div><h3>{title}</h3>
      {here(`scene_${n}_hook`) && <blockquote data-marked={mark(`scene_${n}_hook`)}>{text(`scene_${n}_hook`) || <span className="brief-none">ลบออกแล้ว</span>}</blockquote>}
      <dl>{line(`scene_${n}_points`)}{line(`scene_${n}_visual`)}{line(`scene_${n}_ref`)}</dl></div></li>)}</ol></section>}
    {([['ตัวอย่างที่ต้องการ', sheet.look], ['ตอนโพสต์', sheet.post], ['ค่าใช้จ่าย', sheet.pay]] as const).map(([title, keys]) => keys.some(here) && <section key={title}><h2>{title}</h2><dl className="brief-pairs">{keys.map((key) => line(key))}</dl></section>)}
    {!!empty.length && <p className="brief-blank">{writer ? `ยังว่าง: ${empty.join(', ')} ส่งได้เลยถ้าไม่ต้องใช้` : `ผู้ดูแลยังไม่ได้ใส่ ${empty.join(', ')} ถ้าต้องใช้ ถามได้ในข้อความ`}</p>}
  </div>;
}
