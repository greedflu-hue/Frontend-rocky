import { Check, Copy, FileText } from 'lucide-react';
import { CharCount } from '../../components/CharCount';
import { useEffect, useState } from 'react';
import type { BrandSummaryBrand, BrandSummaryStatus } from '../../api';
import { Notice } from '../../components/RetroNotice';
import { errorMessage } from '../../lib/presentation';
import { reportExcerpt } from './reportText';

type Entry = { brand: BrandSummaryBrand } & (
  { phase: 'loading' | 'missing' | 'error'; message?: string }
  | { phase: 'ready'; report: NonNullable<BrandSummaryStatus['saved_report']> }
);

export function SelectedBrandReports({ runId, brands, loadStatus, onViewReport }: {
  runId: string;
  brands: BrandSummaryBrand[];
  loadStatus: (id: number, signal: AbortSignal) => Promise<BrandSummaryStatus>;
  onViewReport: (id: number) => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [intro, setIntro] = useState('');
  const [copyError, setCopyError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!brands.length || brands.length > 50) return;
    const controller = new AbortController();
    setEntries(brands.map((brand) => ({ brand, phase: 'loading' })));
    setCopied(false);
    for (const brand of brands) {
      void loadStatus(brand.id, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        const entry: Entry = result.saved_report
          ? { brand, phase: 'ready', report: result.saved_report }
          : { brand, phase: 'missing' };
        setEntries((current) => current.map((item) => item.brand.id === brand.id ? entry : item));
      }).catch((error) => {
        if (!controller.signal.aborted) setEntries((current) => current.map((item) => item.brand.id === brand.id
          ? { brand, phase: 'error', message: errorMessage(error) } : item));
      });
    }
    return () => controller.abort();
  }, [brands, loadStatus, attempt]);

  const ready = entries.filter((entry): entry is Extract<Entry, { phase: 'ready' }> => entry.phase === 'ready');
  const complete = brands.length > 0 && brands.length <= 50 && ready.length === brands.length;
  const loading = entries.length === 0 || entries.some((entry) => entry.phase === 'loading');
  const url = new URL('/brand-summary', window.location.origin);
  url.search = new URLSearchParams({ run: runId, brands: brands.map((brand) => brand.id).join(','), view: 'selected' }).toString();
  const canShareLink = url.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const draft = [
    `สรุป ${brands.length} แบรนด์ · ข้อความย่อจากรายงานที่บันทึกไว้`,
    intro.trim(),
    ...ready.map((entry) => `• ${entry.brand.name}\n${reportExcerpt(entry.report.report)}`),
    canShareLink ? `อ่านรายงานฉบับเต็ม (ต้องลงชื่อเข้าใช้):\n${url.href}` : '',
    'โปรดตรวจข้อมูลต้นทางก่อนนำไปตัดสินใจ',
  ].filter(Boolean).join('\n\n');

  async function copyDraft() {
    setCopyError('');
    setCopied(false);
    try {
      if (!navigator.clipboard) throw new Error('เบราว์เซอร์นี้ไม่รองรับการคัดลอก กรุณาเลือกข้อความในร่างแทน');
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch (error) {
      setCopyError(`คัดลอกไม่สำเร็จ: ${errorMessage(error)}`);
    }
  }

  return <section className="sum-embed" aria-labelledby="selected-reports-heading">
    <div>
      <h3 id="selected-reports-heading">รวมรายงานที่เลือก · {brands.length} แบรนด์</h3>
      <p className="sum-muted">อ่านรายงานเดิมโดยไม่เรียก Gemini · นี่คือชุดรายงานล่าสุดและข้อความย่อ ไม่ใช่บทวิเคราะห์เปรียบเทียบข้ามแบรนด์จาก AI</p>
    </div>
    {brands.length > 50 ? <Notice>เลือกได้ไม่เกิน 50 แบรนด์ต่อครั้ง</Notice> : <>
      {loading && <div className="empty" role="status">กำลังเปิดรายงานที่บันทึกไว้ของแบรนด์ที่เลือก</div>}
      <ul className="sum-checks">
        {entries.map((entry) => <li key={entry.brand.id}>
          <div className="grow">
            <strong>{entry.brand.name}</strong>
            <span className="sum-muted">
              {entry.phase === 'loading' ? 'กำลังอ่านรายงานเดิม'
                : entry.phase === 'missing' ? 'ยังไม่มีรายงานที่บันทึกไว้ — ต้องสรุปแบรนด์นี้ก่อน'
                : entry.phase === 'error' ? `เปิดรายงานไม่สำเร็จ: ${entry.message}` : 'มีรายงานที่บันทึกไว้'}
            </span>
          </div>
          {entry.phase === 'ready' && <button type="button" className="btn" onClick={() => onViewReport(entry.brand.id)}>
            <FileText aria-hidden="true" size={16} />&nbsp;อ่าน {entry.brand.name}
          </button>}
        </li>)}
      </ul>
      {!loading && !complete && <Notice tone="warn">
        ยังเตรียมข้อความครบทุกแบรนด์ไม่ได้ กรุณาสร้างรายงานที่ขาดหรือแก้ข้อผิดพลาดก่อน ระบบจะไม่ตัดแบรนด์ออกเงียบ ๆ
      </Notice>}
      {entries.some((entry) => entry.phase === 'error') && <div>
        <button type="button" className="btn" onClick={() => setAttempt((value) => value + 1)}>ลองเปิดรายงานอีกครั้ง</button>
      </div>}
      {complete && <div className="sum-box">
        <h3>ร่างข้อความสำหรับ LINE</h3>
        <p className="sum-muted">ยกข้อความช่วงต้นจากสรุปภาพรวมของแต่ละแบรนด์ ไม่สร้างอันดับ ตัวเลข หรือข้อแนะนำใหม่</p>
        <div className="field">
          <label htmlFor="selected-intro">ข้อความนำสำหรับทีม (ไม่บังคับ)</label>
          <textarea id="selected-intro" className="textarea" rows={2} maxLength={300} value={intro}
            onChange={(event) => { setIntro(event.target.value); setCopied(false); }} placeholder="เช่น ประเด็นที่อยากให้ทีมช่วยพิจารณา" />
          <CharCount value={intro} max={300} />
        </div>
        <div className="field">
          <label htmlFor="selected-draft">ตัวอย่างข้อความที่จะคัดลอก</label>
          <textarea id="selected-draft" className="textarea" style={{ minHeight: 256 }} readOnly rows={12} value={draft} />
        </div>
        {!canShareLink && <Notice tone="warn">
          คัดลอกได้เฉพาะข้อความ ยังไม่แนบลิงก์ localhost เพราะทีมเปิดจากเครื่องอื่นไม่ได้ ต้อง deploy เว็บ/API ด้วย HTTPS ก่อน
        </Notice>}
        <p className="sum-muted mono" style={{ fontSize: '.875rem' }}>
          ร่างข้อความนำยังไม่บันทึกถาวรและยังไม่ส่งเข้า LINE · หากต้องการวิเคราะห์ข้ามแบรนด์ให้ใช้เมนูบทวิเคราะห์รวม ส่วน Flex Message ยังไม่เชื่อมต่อ
        </p>
        {copyError && <Notice>{copyError}</Notice>}
        <div><button type="button" className="btn btn--primary" onClick={() => void copyDraft()}>{copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}&nbsp;{copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความสรุป'}</button></div>
        {copied && <Notice tone="ok">คัดลอกข้อความแล้ว — ยังไม่ได้ส่งเข้า LINE</Notice>}
      </div>}
    </>}
  </section>;
}
