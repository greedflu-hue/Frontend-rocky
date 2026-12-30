import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Copy, Download } from 'lucide-react';
import { api } from '../api';
import { Alert } from '../components/Alert';
import { LinkedText } from '../components/LinkedText';
import { Loading } from '../components/Loading';
import { Toast } from '../components/Toast';
import { fieldLabel, imageLabel, kolPaper, type BriefImage, type SharedBrief } from '../features/briefs/brief';
import { Pictures } from '../features/briefs/BriefImages';
import { savePdf } from '../features/briefs/savePdf';
import { errorMessage } from '../lib/presentation';
import '../styles/briefs.css';
import '../styles/flow.css';
import '../styles/shared-brief.css';

const copyable = ['caption', 'hashtags'].map(fieldLabel);

/** Public: what a KOL sees from the link in the brief. Read only, without an account and without the money. */
export function SharedBriefPage() {
  const { key = '' } = useParams();
  const [brief, setBrief] = useState<SharedBrief>();
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [making, setMaking] = useState(false);

  const load = useCallback(() => api<SharedBrief>(`shared-briefs/${encodeURIComponent(key)}/`).then((next) => { setBrief(next); setClosed(false); setError(''); },
    (reason) => reason?.gone ? setClosed(true) : setError(errorMessage(reason))), [key]);
  useEffect(() => {
    void load();
    const again = () => { if (document.visibilityState === 'visible') void load(); }; // the team may have changed it since
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [load]);

  const title = String(brief?.data.campaign || 'บรีฟงาน');
  useEffect(() => { document.title = `${title} · ShugarVibe`; }, [title]);
  useEffect(() => {
    const robots = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(robots);
    return () => robots.remove();
  }, []);

  const src = (image: BriefImage) => `/api/shared-briefs/${encodeURIComponent(key)}/images/${image.id}/`;
  const copy = (text: string, label: string) => navigator.clipboard.writeText(text).then(() => setToast(`คัดลอก${label}แล้ว`), () => setError('คัดลอกไม่ได้ ลองเลือกข้อความแล้วคัดลอกเอง'));
  async function download() {
    setMaking(true); setError('');
    try { await savePdf(title, brief!.kol, brief!.data, brief!.images, src); setToast('ดาวน์โหลด PDF แล้ว'); }
    catch (reason) { console.error(reason); setError('ทำไฟล์ PDF ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
    finally { setMaking(false); }
  }

  const { first, rest } = brief ? kolPaper(brief.data, brief.images) : { first: [], rest: [] };
  return <main className="retro workspace-theme sv-shared">
    <header><span className="sv-brand"><span className="sv-brand__mark" aria-hidden="true"><span>SHU</span><span>GAR</span></span><span className="sv-brand__name">ShugarVibe</span></span>
      {brief && !closed && <button type="button" className="btn" disabled={making} onClick={() => void download()}><Download size={16} aria-hidden="true" />{making ? 'กำลังทำไฟล์…' : 'ดาวน์โหลด PDF'}</button>}</header>
    {closed ? <section className="sv-shared__closed"><h1>เปิดบรีฟนี้ไม่ได้</h1><p>ลิงก์นี้ปิดแล้วหรือไม่ถูกต้อง ขอลิงก์ใหม่จากคนที่ส่งบรีฟให้คุณ</p></section>
      : <>
        {error && <Alert>{error}{!brief && <> <button type="button" className="link-button" onClick={() => void load()}>ลองใหม่</button></>}</Alert>}
        {!brief ? !error && <Loading label="กำลังเปิดบรีฟ" /> : <article className="briefs"><div className="brief-sheet">
          <div className="sv-shared__title"><h1>{title}</h1><p>บรีฟสำหรับ {brief.kol}</p></div>
          {!!first.length && <dl className="brief-key">{first.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
          {rest.map((part) => <section key={part.title}><h2>{part.title}</h2><dl>
            {part.lines.map(([label, text]) => <div key={label} className="brief-field"><dt>{label}
              {copyable.includes(label) && <button type="button" className="link-button" aria-label={`คัดลอก${label}`} onClick={() => void copy(text, label)}><Copy size={16} aria-hidden="true" />คัดลอก</button>}</dt>
              <dd><LinkedText text={text} /></dd></div>)}
            {!!part.images.length && <div className="brief-field"><dt>{imageLabel(part.images[0].slot)}</dt><dd><Pictures images={part.images} of={part.title} src={src} /></dd></div>}</dl></section>)}
          {!first.length && !rest.length && <p>ยังไม่มีรายละเอียดในบรีฟนี้</p>}
          <footer>ทีมอาจแก้บรีฟนี้ได้ หน้านี้แสดงข้อมูลล่าสุดเสมอ ถ้ามีคำถาม ติดต่อคนที่ส่งลิงก์ให้คุณ</footer>
        </div></article>}</>}
    <Toast message={toast} onClose={() => setToast('')} />
  </main>;
}
