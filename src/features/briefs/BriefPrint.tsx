import { createPortal } from 'react-dom';
import { LinkedText } from '../../components/LinkedText';
import { fieldLabel, handoff, momentLabel, type Brief, type BriefData } from './brief';

const Lines = ({ lines }: { lines: { key: string; label: string; text: string }[] }) => <dl className="brief-print__lines">
  {lines.map(({ key, label, text }) => <div key={key}><dt>{label}</dt><dd><LinkedText text={text} /></dd></div>)}</dl>;

/** What the browser prints or saves as a PDF in place of the page: the brief cut down to what is handed on. It is never seen on screen. */
export function BriefPrint({ brief, data }: { brief: Brief; data: BriefData }) {
  const { focus, products, scenes, look, post } = handoff(data);
  const text = (key: string) => String(data[key] ?? '').trim();
  return createPortal(<article className="brief-print" lang="th">
    <h1>{text('campaign') || 'ยังไม่ตั้งชื่อแคมเปญ'}</h1>
    <p>KOL {brief.kol} · ผู้ดูแล {brief.manager}</p>
    <dl className="brief-print__facts">
      {(['draft_due', 'post_at'] as const).map((key) => <div key={key}><dt>{fieldLabel(key)}</dt><dd>{momentLabel(text(key)) || 'ยังไม่กำหนด'}</dd></div>)}
      <div><dt>แพลตฟอร์ม</dt><dd>{data.platforms?.join(' · ') || 'ยังไม่เลือก'}</dd></div>
      <div><dt>งานที่ต้องส่ง</dt><dd>{text('scope') || 'ยังไม่ระบุ'}</dd>{text('clip_length') && <small>ยาว {text('clip_length')}</small>}</div></dl>
    {focus && <section className="brief-print__focus"><h2>สิ่งที่ต้องเน้น</h2><p><LinkedText text={focus} /></p></section>}
    {!!products.length && <section><h2>สินค้า</h2>{products.map(({ name, about, lines }, index) => <div key={index} className="brief-print__product">
      <h3>{name || `สินค้า ${index + 1}`}</h3>{about && <small>{about}</small>}<Lines lines={lines} /></div>)}</section>}
    {!!scenes.length && <section><h2>คลิปนี้เล่าอะไร</h2><ol>{scenes.map(({ title, hook, lines }, index) => <li key={title}><b>{index + 1}</b>
      <div><h3>{title}</h3>{hook && <blockquote>{hook}</blockquote>}<Lines lines={lines} /></div></li>)}</ol></section>}
    {!!look.length && <section><h2>ตัวอย่างที่ต้องการ</h2><Lines lines={look} /></section>}
    {!!post.length && <section><h2>ตอนโพสต์</h2><Lines lines={post} /></section>}
  </article>, document.body);
}
